// Movement and collisions, in the style of the classic arcade soccer loop
// the reference game uses: bodies accelerate, friction bleeds speed every
// step, and circles push each other apart on contact. Everything here is
// written for this game — its own constants, its own kick and pass impulses,
// and a ball that bounces off the pitch walls except through a goal mouth.
import { BALL, GOAL, PITCH, PLAYER } from './config.js';

export function magnitude(x, y) {
  return Math.sqrt(x * x + y * y);
}

function clampSpeed(body, max) {
  const speed = magnitude(body.vx, body.vy);
  if (speed > max) {
    body.vx *= max / speed;
    body.vy *= max / speed;
  }
}

/** Accelerate a player toward `direction` (unit-ish x/y), with friction. */
export function movePlayer(player, direction, dt, sprinting) {
  const max = sprinting && player.stamina > 0 ? PLAYER.sprintSpeed : PLAYER.maxSpeed;
  if (direction.x !== 0 || direction.y !== 0) {
    const len = magnitude(direction.x, direction.y);
    player.vx += (direction.x / len) * PLAYER.accel * dt;
    player.vy += (direction.y / len) * PLAYER.accel * dt;
    player.facingX = direction.x / len;
    player.facingY = direction.y / len;
  }
  // Friction: 0.90 of the speed survives each 1/60s step at rest, less while running.
  const drag = direction.x !== 0 || direction.y !== 0 ? 0.94 : 0.86;
  player.vx *= drag;
  player.vy *= drag;
  clampSpeed(player, max);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (sprinting && (direction.x !== 0 || direction.y !== 0) && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + PLAYER.sprintRegen * dt);
  }
}

/** Roll the ball: friction every step, then move it. */
export function moveBall(ball, dt) {
  ball.vx *= BALL.friction;
  ball.vy *= BALL.friction;
  if (magnitude(ball.vx, ball.vy) < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  clampSpeed(ball, BALL.maxSpeed);
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
}

/** Push two circles apart and trade a little of their velocity. */
export function collideCircles(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = magnitude(dx, dy);
  const overlap = a.radius + b.radius - dist;
  if (overlap <= 0) return false;
  const nx = dist === 0 ? 1 : dx / dist;
  const ny = dist === 0 ? 0 : dy / dist;
  const push = overlap / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  // Exchange the closing speed along the contact normal, softly.
  const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (closing < 0) {
    const impulse = -closing * 0.6;
    a.vx -= nx * impulse;
    a.vy -= ny * impulse;
    b.vx += nx * impulse;
    b.vy += ny * impulse;
  }
  return true;
}

/** A player touching the ball kicks it: the ball takes the player's motion
 *  plus a kick along the player's facing, so a running touch travels. */
export function kickBall(player, ball) {
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const dist = magnitude(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;
  const run = magnitude(player.vx, player.vy);
  const power = PLAYER.kickPower * (0.55 + 0.45 * Math.min(1, run / PLAYER.maxSpeed));
  ball.vx = nx * power + player.vx * 0.55;
  ball.vy = ny * power + player.vy * 0.55;
  clampSpeed(ball, BALL.maxSpeed);
  return power;
}

/** Keep a player inside the pitch (goalkeepers may step into the goal box). */
export function keepPlayerInPitch(player) {
  const p = PITCH;
  if (player.x - player.radius < p.x) {
    player.x = p.x + player.radius;
    if (player.vx < 0) player.vx = 0;
  }
  if (player.x + player.radius > p.x + p.width) {
    player.x = p.x + p.width - player.radius;
    if (player.vx > 0) player.vx = 0;
  }
  if (player.y - player.radius < p.y) {
    player.y = p.y + player.radius;
    if (player.vy < 0) player.vy = 0;
  }
  if (player.y + player.radius > p.y + p.height) {
    player.y = p.y + p.height - player.radius;
    if (player.vy > 0) player.vy = 0;
  }
}

/**
 * Bounce the ball off the pitch walls. Returns 'foxes' when the ball crosses
 * the Waves' goal line inside the mouth (Foxes score), 'waves' for the
 * opposite goal, and null otherwise. The goal mouth is a gap in the wall:
 * anywhere else the ball bounces back.
 */
export function bounceBall(ball) {
  const p = PITCH;
  const cy = p.y + p.height / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL.halfHeight - ball.radius * 0.4;
  if (ball.x - ball.radius < p.x) {
    if (inMouth) {
      // The ball is in the net: stop it inside the goal instead of letting
      // it fly through the stands.
      ball.x = Math.max(p.x - GOAL.depth, ball.x);
      ball.vx = 0;
      ball.vy *= 0.6;
      return 'waves';
    }
    ball.x = p.x + ball.radius;
    if (ball.vx < 0) ball.vx = -ball.vx * 0.82;
  }
  if (ball.x + ball.radius > p.x + p.width) {
    if (inMouth) {
      ball.x = Math.min(p.x + p.width + GOAL.depth, ball.x);
      ball.vx = 0;
      ball.vy *= 0.6;
      return 'foxes';
    }
    ball.x = p.x + p.width - ball.radius;
    if (ball.vx > 0) ball.vx = -ball.vx * 0.82;
  }
  if (ball.y - ball.radius < p.y) {
    ball.y = p.y + ball.radius;
    if (ball.vy < 0) ball.vy = -ball.vy * 0.82;
  }
  if (ball.y + ball.radius > p.y + p.height) {
    ball.y = p.y + p.height - ball.radius;
    if (ball.vy > 0) ball.vy = -ball.vy * 0.82;
  }
  return null;
}
