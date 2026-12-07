// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (chase the ball, shoot when close to the opposing
// goal), so the frame is what a short game really looks like and the same
// seed always gives the same frame.
import { MATCH_SECONDS, PITCH, STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL } from './world.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { attackGoalCentre } from './ai.js';
import { magnitude } from './physics.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 32;
const GOAL_LIMIT_SECONDS = 110;

/** Drive the Foxes' controlled player toward the ball; shoot in range. */
function autopilot(world) {
  const state = world.state;
  const me = state.players[0][state.controlled];
  const ball = state.ball;
  const goal = attackGoalCentre(state.teams[0]);
  const dx = ball.x - me.x;
  const dy = ball.y - me.y;
  const dist = magnitude(dx, dy);
  const move = { x: 0, y: 0 };
  if (dist > 4) {
    move.x = dx / dist;
    move.y = dy / dist;
  }
  const close = dist < me.radius + ball.radius + 10;
  const inRange = magnitude(goal.x - me.x, goal.y - me.y) < 380 && me.x > PITCH.x + PITCH.width * 0.4;
  // Aim at the far post, not at the goalkeeper.
  const farPost = goal.y + (me.y < PITCH.y + PITCH.height / 2 ? 55 : -55);
  return {
    move,
    sprint: dist > 260,
    pass: false,
    shoot: close && inRange,
    pointerInside: true,
    pointerX: goal.x,
    pointerY: farPost,
  };
}

function idleInput() {
  return { move: { x: 0, y: 0 }, sprint: false, pass: false, shoot: false, pointerInside: false, pointerX: 0, pointerY: 0 };
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset(0);
  const state = world.state;
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    state.phase = 'play';
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, autopilot(world));
    state.phase = 'title';
    state.clock = MATCH_SECONDS;
    state.score = [0, 0];
    return { screen: SCREEN_TITLE };
  }
  state.phase = 'play';
  if (name === 'play') {
    let goalSeen = false;
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world));
      if (events & EVENT_GOAL) goalSeen = true;
    }
    // If the scene ended mid-celebration, play through the kickoff so the
    // cover shows a live mid-match frame, not the goal banner.
    for (let i = 0; i < 5 / STEP && state.phase === 'goal'; i += 1) {
      world.step(STEP, idleInput());
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    for (let i = 0; i < GOAL_LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world));
      if (events & EVENT_GOAL) break;
      if (state.phase === 'fulltime') break;
    }
    if (state.phase === 'goal') {
      for (let i = 0; i < 1.2 / STEP; i += 1) world.step(STEP, idleInput());
      return { screen: SCREEN_GOAL };
    }
    // No goal in the window: fall back to a live play frame.
    return { screen: SCREEN_PLAY };
  }
  // end: play the whole match out.
  for (let i = 0; i < (MATCH_SECONDS + 20) / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world));
    if (events & EVENT_FULLTIME) break;
  }
  return { screen: SCREEN_OVER };
}
