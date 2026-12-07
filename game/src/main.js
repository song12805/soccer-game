// Boot and the main loop: a fixed-step simulation at 60 steps a second,
// screens for the title, play, pause, goal and full time, and the
// ?shot=start|play|goal|end scenes the screenshots are taken from. With a
// shot in the URL the game stages that scene once and stops, so the frame
// is the same every run.
import { FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_RESTART, ACTION_SHOOT, createInput } from './input.js';
import { EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_PASS, EVENT_SHOOT, createWorld } from './world.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1);
const shot = params.get('shot');
const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas);
const audio = createAudio();
// A read-only handle for local testing and debugging.
window.__ember = { world, get screen() { return screen; } };

let screen = SCREEN_TITLE;
let best = null;
try {
  best = window.localStorage.getItem('ember-foxes.best');
} catch {
  best = null;
}

function saveBest() {
  const state = world.state;
  const result = `${state.teams[0].short} ${state.score[0]}-${state.score[1]} ${state.teams[1].short}`;
  if (best === null || state.score[0] > state.score[1]) {
    best = result;
    try {
      window.localStorage.setItem('ember-foxes.best', result);
    } catch {
      // Private mode: the game still plays, the best just does not persist.
    }
  }
}

function humanInput() {
  const move = input.move();
  const actions = input.takeActions();
  return {
    move,
    sprint: input.sprinting(),
    pass: (actions & ACTION_PASS) !== 0,
    shoot: (actions & ACTION_SHOOT) !== 0,
    pointerInside: input.pointer.inside,
    pointerX: input.pointer.x,
    pointerY: input.pointer.y,
    confirm: (actions & ACTION_CONFIRM) !== 0,
    pause: (actions & ACTION_PAUSE) !== 0,
    restart: (actions & ACTION_RESTART) !== 0,
  };
}

const input = createInput(canvas, (x, y) => renderer.toField(x, y));

// Screenshot mode: stage the scene, draw it once, and stop.
if (shot !== null) {
  const staged = stageShot(shot, world);
  renderer.render(world.state, staged.screen, best, 0);
} else {
  let last = performance.now();
  let accumulator = 0;
  let time = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    time += elapsed;

    const probe = humanInput();
    if (probe.confirm) audio.unlock();
    if (screen === SCREEN_TITLE) {
      if (probe.confirm) {
        world.state.phase = 'play';
        screen = SCREEN_PLAY;
        audio.unlock();
        audio.whistle(false);
      }
    } else if (screen === SCREEN_PLAY || screen === SCREEN_GOAL) {
      if (probe.pause) {
        screen = SCREEN_PAUSED;
      } else if (probe.restart) {
        world.reset(0);
        screen = SCREEN_TITLE;
      }
    } else if (screen === SCREEN_PAUSED) {
      if (probe.pause || probe.confirm) screen = world.state.phase === 'goal' ? SCREEN_GOAL : SCREEN_PLAY;
      else if (probe.restart) {
        world.reset(0);
        screen = SCREEN_TITLE;
      }
    } else if (screen === SCREEN_OVER) {
      if (probe.restart || probe.confirm) {
        world.reset(0);
        screen = SCREEN_TITLE;
      }
    }

    if (screen === SCREEN_PLAY || screen === SCREEN_GOAL) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const inputForStep = {
          move: probe.move,
          sprint: probe.sprint,
          pass: probe.pass,
          shoot: probe.shoot,
          pointerInside: probe.pointerInside,
          pointerX: probe.pointerX,
          pointerY: probe.pointerY,
        };
        const events = world.step(STEP, inputForStep);
        if (events & EVENT_GOAL) {
          screen = SCREEN_GOAL;
          audio.cheer();
          audio.whistle(false);
        }
        if (events & EVENT_FULLTIME) {
          screen = SCREEN_OVER;
          audio.whistle(true);
          saveBest();
        }
        if (events & EVENT_KICK) audio.kick();
        if (events & EVENT_PASS) audio.pass();
        if (events & EVENT_SHOOT) audio.shoot();
        // One-shot actions are consumed by the first step of the frame.
        inputForStep.pass = false;
        inputForStep.shoot = false;
      }
      if (world.state.phase === 'play' && screen === SCREEN_GOAL) screen = SCREEN_PLAY;
    }
    renderer.render(world.state, screen, best, time);
  }
  requestAnimationFrame(frame);
}
