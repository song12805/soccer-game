// The match itself: state, kickoff, goals, the clock, stamina-aware
// movement, and the events a step can produce. No drawing and no browser in
// here — step() advances one fixed step and returns what happened as bit
// flags, so the caller can react without the world knowing about screens
// or sound. Nothing here allocates after createWorld returns.
import { BALL, GOAL, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAMS, GOAL_CELEBRATION_SECONDS } from './config.js';
import { aiTarget, aiWantsPass, aiWantsShot, attackGoalCentre, bestPassTarget, formationSpot, steerToward } from './ai.js';
import { bounceBall, collideCircles, keepPlayerInPitch, kickBall, magnitude, moveBall, movePlayer } from './physics.js';

export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_KICK = 4;
export const EVENT_PASS = 8;
export const EVENT_SHOOT = 16;

export function createWorld(random) {
  const players = [[], []];
  const state = {
    teams: TEAMS,
    players,
    ball: { x: 0, y: 0, vx: 0, vy: 0, radius: BALL.radius, trail: [] },
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: 'title', // title | play | goal | fulltime
    goalTimer: 0,
    lastScorer: -1,
    controlled: 4, // Foxes forward starts on the ball
    possession: -1, // team index with the ball, or -1 when loose
    crowd: 0.25,
    winner: -1, // 0 foxes, 1 waves, 2 draw, -1 undecided
    elapsed: 0,
  };

  function placePlayers(kickoffTeam) {
    for (let t = 0; t < 2; t += 1) {
      for (let i = 0; i < 5; i += 1) {
        const spot = formationSpot(TEAMS[t], i);
        const player = players[t][i];
        player.x = spot.x;
        player.y = spot.y;
        player.vx = 0;
        player.vy = 0;
        player.radius = PLAYER.radius;
        player.stamina = 100;
        player.facingX = TEAMS[t].attack;
        player.facingY = 0;
        player.kickCooldown = 0;
        player.number = TEAMS[t].numbers[i];
        player.role = TEAMS[t].formation[i].role;
      }
    }
    // The kickoff team's forward starts on the ball at the centre spot.
    const fw = players[kickoffTeam][4];
    fw.x = PITCH.x + PITCH.width / 2 + (TEAMS[kickoffTeam].attack === 1 ? -30 : 30);
    fw.y = PITCH.y + PITCH.height / 2;
    state.ball.x = PITCH.x + PITCH.width / 2;
    state.ball.y = PITCH.y + PITCH.height / 2;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.trail.length = 0;
    state.possession = kickoffTeam;
    state.controlled = 4;
  }

  function reset(kickoffTeam) {
    for (let t = 0; t < 2; t += 1) {
      for (let i = 0; i < 5; i += 1) {
        if (!players[t][i]) {
          players[t][i] = { x: 0, y: 0, vx: 0, vy: 0, radius: PLAYER.radius, stamina: 100, facingX: TEAMS[t].attack, facingY: 0, kickCooldown: 0, number: TEAMS[t].numbers[i], role: TEAMS[t].formation[i].role };
        }
      }
    }
    placePlayers(kickoffTeam);
    state.score = [0, 0];
    state.clock = MATCH_SECONDS;
    state.phase = 'title';
    state.goalTimer = 0;
    state.lastScorer = -1;
    state.crowd = 0.25;
    state.winner = -1;
    state.elapsed = 0;
  }

  function nearestPlayer(teamIndex, x, y) {
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < 5; i += 1) {
      const p = players[teamIndex][i];
      const d = magnitude(p.x - x, p.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return { index: best, dist: bestDist };
  }

  function shootBall(from, tx, ty, power) {
    const dx = tx - from.x;
    const dy = ty - from.y;
    const dist = magnitude(dx, dy) || 1;
    state.ball.vx = (dx / dist) * power;
    state.ball.vy = (dy / dist) * power;
    from.kickCooldown = 0.3;
  }

  function passBall(teamIndex, playerIndex) {
    const target = bestPassTarget(teamIndex, playerIndex, state);
    if (target < 0) return false;
    const me = players[teamIndex][playerIndex];
    const mate = players[teamIndex][target];
    const leadX = mate.x + mate.vx * 0.35;
    const leadY = mate.y + mate.vy * 0.35;
    shootBall(me, leadX, leadY, PLAYER.passPower);
    return true;
  }

  /** One fixed step of live play. `human` carries the controlled player's
   *  movement, sprinting and one-shot actions for this step. */
  function step(dt, human) {
    let events = 0;
    state.elapsed += dt;
    if (state.phase === 'play') {
      state.clock = Math.max(0, state.clock - dt);
      if (state.clock <= 0) {
        state.phase = 'fulltime';
        state.winner = state.score[0] === state.score[1] ? 2 : state.score[0] > state.score[1] ? 0 : 1;
        return EVENT_FULLTIME;
      }
    }
    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      state.crowd = Math.max(0.55, state.crowd - dt * 0.12);
      if (state.goalTimer <= 0) {
        // Kick off again: the team that conceded restarts.
        placePlayers(1 - state.lastScorer);
        state.phase = 'play';
      }
    }

    const ball = state.ball;
    // --- move the players -------------------------------------------------
    for (let t = 0; t < 2; t += 1) {
      for (let i = 0; i < 5; i += 1) {
        const p = players[t][i];
        if (p.kickCooldown > 0) p.kickCooldown -= dt;
        if (t === 0 && i === state.controlled && state.phase === 'play') {
          movePlayer(p, human.move, dt, human.sprint);
          continue;
        }
        const target = aiTarget(t, i, state);
        const dir = steerToward(p, target);
        // Goalkeepers shuffle; they never sprint after the ball.
        if (i === 0) {
          dir.x *= 0.55;
          dir.y *= 0.55;
        }
        // AI never sprints; it runs at a steady pressing pace.
        movePlayer(p, dir, dt, false);
        // AI ball carrier: shoot or pass when the moment is right.
        const touching = magnitude(p.x - ball.x, p.y - ball.y) < p.radius + ball.radius + 4;
        if (touching && state.possession === t && p.kickCooldown <= 0) {
          const goal = attackGoalCentre(TEAMS[t]);
          if (aiWantsShot(t, i, state, random)) {
            // Aim at the far post, not at the goalkeeper.
            const farPost = goal.y + (p.y < PITCH.y + PITCH.height / 2 ? 55 : -55);
            shootBall(p, goal.x, farPost, PLAYER.shootPower);
            events |= EVENT_SHOOT;
          } else if (aiWantsPass(t, i, state)) {
            if (passBall(t, i)) events |= EVENT_PASS;
          }
        }
      }
    }

    // --- human one-shot actions -------------------------------------------
    if (state.phase === 'play') {
      const me = players[0][state.controlled];
      const touching = magnitude(me.x - ball.x, me.y - ball.y) < me.radius + ball.radius + 6;
      if (human.pass && touching && me.kickCooldown <= 0) {
        if (passBall(0, state.controlled)) events |= EVENT_PASS;
      }
      if (human.shoot && touching && me.kickCooldown <= 0) {
        const tx = human.pointerInside ? human.pointerX : attackGoalCentre(TEAMS[0]).x;
        const ty = human.pointerInside ? human.pointerY : attackGoalCentre(TEAMS[0]).y;
        shootBall(me, tx, ty, PLAYER.shootPower);
        events |= EVENT_SHOOT;
      }
    }

    // --- player-player and player-ball contact ----------------------------
    for (let t = 0; t < 2; t += 1) {
      for (let i = 0; i < 5; i += 1) {
        for (let u = t; u < 2; u += 1) {
          for (let j = u === t ? i + 1 : 0; j < 5; j += 1) {
            collideCircles(players[t][i], players[u][j]);
          }
        }
        keepPlayerInPitch(players[t][i]);
      }
    }
    // During a goal celebration the ball stays in the net; players mill
    // around behind the banner instead of kicking it back out.
    const frozen = state.phase === 'goal';
    if (!frozen) {
    for (let t = 0; t < 2; t += 1) {
      for (let i = 0; i < 5; i += 1) {
        const p = players[t][i];
        const dist = magnitude(p.x - ball.x, p.y - ball.y);
        if (dist < p.radius + ball.radius) {
          const nx = (ball.x - p.x) / (dist || 1);
          const ny = (ball.y - p.y) / (dist || 1);
          const ballSpeed = magnitude(ball.vx, ball.vy);
          const closing = ball.vx * -nx + ball.vy * -ny; // >0: ball flying at the player
          if (ballSpeed > 420 && closing > 0) {
            // A hard shot parries off the player instead of being trapped:
            // reflect the ball and let it fly on.
            const vn = ball.vx * nx + ball.vy * ny;
            ball.vx -= 1.7 * vn * nx;
            ball.vy -= 1.7 * vn * ny;
            p.kickCooldown = 0.15;
            events |= EVENT_KICK;
          } else if (ballSpeed > 420) {
            // The ball is already flying away: let it go, just un-overlap.
            ball.x = p.x + nx * (p.radius + ball.radius);
            ball.y = p.y + ny * (p.radius + ball.radius);
          } else {
            // Dribble: a slow touch carries the ball; a fast touch kicks it.
            const speed = magnitude(p.vx, p.vy);
            if (speed > 240 && p.kickCooldown <= 0) {
              kickBall(p, ball);
              p.kickCooldown = 0.22;
              events |= EVENT_KICK;
            } else {
              ball.x = p.x + nx * (p.radius + ball.radius - 2);
              ball.y = p.y + ny * (p.radius + ball.radius - 2);
              ball.vx = p.vx * 0.92;
              ball.vy = p.vy * 0.92;
            }
          }
          state.possession = t;
        }
      }
    }

    // --- ball --------------------------------------------------------------
    moveBall(ball, dt);
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 14) ball.trail.shift();
    const goalTeam = bounceBall(ball);
    if (goalTeam !== null && state.phase === 'play') {
      const scorer = goalTeam === 'foxes' ? 0 : 1;
      state.score[scorer] += 1;
      state.lastScorer = scorer;
      state.phase = 'goal';
      state.goalTimer = GOAL_CELEBRATION_SECONDS;
      state.crowd = 1;
      events |= EVENT_GOAL;
      return events;
    }
    }

    // --- possession + control switching --------------------------------------
    let owner = -1;
    let ownerDist = Infinity;
    for (let t = 0; t < 2; t += 1) {
      for (let i = 0; i < 5; i += 1) {
        const d = magnitude(players[t][i].x - ball.x, players[t][i].y - ball.y);
        if (d < ownerDist) {
          ownerDist = d;
          owner = t;
        }
      }
    }
    state.possession = ownerDist < 130 ? owner : -1;
    if (state.possession === 0) {
      const near = nearestPlayer(0, ball.x, ball.y);
      if (near.index > 0 && near.dist < 170) state.controlled = near.index;
    }
    if (state.crowd > 0.25) state.crowd = Math.max(0.25, state.crowd - dt * 0.1);
    return events;
  }

  reset(0);
  return { state, reset, step };
}
