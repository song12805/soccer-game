// Team intelligence: formation spots, pressing, support runs, goalkeeping
// and shooting. Every decision is a pure function of the world state, so the
// screenshot autopilot and live play share the same brains. The controlled
// player is left alone; everyone else steers toward a target each step.
import { GOAL, PITCH, PLAYER } from './config.js';
import { magnitude } from './physics.js';

/** Formation spot for a player, in pitch coordinates. */
export function formationSpot(team, playerIndex) {
  const spot = team.formation[playerIndex];
  const x = team.attack === 1
    ? PITCH.x + spot.x * PITCH.width
    : PITCH.x + (1 - spot.x) * PITCH.width;
  return { x, y: PITCH.y + spot.y * PITCH.height };
}

/** The goal a team attacks: its centre, in pitch coordinates. */
export function attackGoalCentre(team) {
  const x = team.attack === 1 ? PITCH.x + PITCH.width : PITCH.x;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

/** The goal a team defends. */
export function defendGoalCentre(team) {
  const x = team.attack === 1 ? PITCH.x : PITCH.x + PITCH.width;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

function closestToBall(players, ball) {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < players.length; i += 1) {
    const d = magnitude(players[i].x - ball.x, players[i].y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return { index: best, dist: bestDist };
}

/**
 * Where an AI player wants to be, and how hard it wants to get there
 * (0 to 1). `controlled` is the index of the human-controlled player on
 * that team, or -1 when the whole team is AI-driven.
 */
export function aiTarget(teamIndex, playerIndex, world) {
  const team = world.teams[teamIndex];
  const me = world.players[teamIndex][playerIndex];
  const ball = world.ball;
  const myGoal = defendGoalCentre(team);
  const theirGoal = attackGoalCentre(team);
  const spot = formationSpot(team, playerIndex);
  // Formation spots lean toward the ball, so the team shifts as a unit.
  const leanX = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.22;
  const leanY = (ball.y - (PITCH.y + PITCH.height / 2)) * 0.28;
  const home = { x: spot.x + leanX, y: spot.y + leanY };

  // Goalkeeper: hold the line, track the ball, come out only for a close ball.
  if (playerIndex === 0) {
    const ballDist = magnitude(ball.x - me.x, ball.y - me.y);
    if (ballDist < 110 && Math.abs(ball.x - myGoal.x) < 220) {
      return { x: ball.x, y: ball.y, effort: 1 };
    }
    const gx = myGoal.x + (team.attack === 1 ? 42 : -42);
    const gy = Math.max(
      PITCH.y + PITCH.height / 2 - GOAL.halfHeight - 30,
      Math.min(PITCH.y + PITCH.height / 2 + GOAL.halfHeight + 30, ball.y),
    );
    return { x: gx, y: gy, effort: 0.85 };
  }

  const closest = closestToBall(world.players[teamIndex], ball);
  const ballLoose = world.possession === -1;
  const weHaveIt = world.possession === teamIndex;
  const theyHaveIt = world.possession === 1 - teamIndex;

  // Closest outfield player presses the ball when it is loose or theirs.
  if (closest.index === playerIndex && (ballLoose || theyHaveIt)) {
    return { x: ball.x, y: ball.y, effort: 1 };
  }
  // When we have the ball, the others push upfield into support spots.
  if (weHaveIt) {
    const push = team.attack === 1 ? 90 : -90;
    return { x: home.x + push, y: home.y, effort: 0.7 };
  }
  // Otherwise hold shape, shading toward the ball carrier.
  return { x: home.x, y: home.y, effort: 0.62 };
}

/** Normalised steering toward a target, or {0,0} once close. */
export function steerToward(me, target) {
  const dx = target.x - me.x;
  const dy = target.y - me.y;
  const dist = magnitude(dx, dy);
  if (dist < 6) return { x: 0, y: 0 };
  return { x: dx / dist, y: dy / dist };
}

/**
 * Should the AI ball carrier shoot? True when close to the opposing goal
 * and roughly in front of it, with a little seeded randomness so not every
 * approach ends the same way.
 */
export function aiWantsShot(teamIndex, playerIndex, world, random) {
  const team = world.teams[teamIndex];
  const me = world.players[teamIndex][playerIndex];
  const goal = attackGoalCentre(team);
  const dist = magnitude(goal.x - me.x, goal.y - me.y);
  if (dist > 330) return false;
  const inFront = team.attack === 1 ? me.x > PITCH.x + PITCH.width * 0.45 : me.x < PITCH.x + PITCH.width * 0.55;
  return inFront && random() < 0.09;
}

/** Should the AI ball carrier pass? True when an opponent is closing in. */
export function aiWantsPass(teamIndex, playerIndex, world) {
  const me = world.players[teamIndex][playerIndex];
  const foes = world.players[1 - teamIndex];
  for (let i = 0; i < foes.length; i += 1) {
    if (magnitude(foes[i].x - me.x, foes[i].y - me.y) < 52) return true;
  }
  return false;
}

/** The teammate best placed to receive a pass from `me`. */
export function bestPassTarget(teamIndex, playerIndex, world) {
  const team = world.teams[teamIndex];
  const me = world.players[teamIndex][playerIndex];
  const goal = attackGoalCentre(team);
  let best = -1;
  let bestScore = -Infinity;
  for (let i = 1; i < world.players[teamIndex].length; i += 1) {
    if (i === playerIndex) continue;
    const mate = world.players[teamIndex][i];
    // Prefer teammates further upfield and in space.
    const forward = team.attack === 1 ? mate.x - me.x : me.x - mate.x;
    let space = Infinity;
    for (let j = 0; j < world.players[1 - teamIndex].length; j += 1) {
      const foe = world.players[1 - teamIndex][j];
      space = Math.min(space, magnitude(foe.x - mate.x, foe.y - mate.y));
    }
    const score = forward * 0.9 + Math.min(space, 200) * 0.8 - magnitude(mate.x - me.x, mate.y - me.y) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}
