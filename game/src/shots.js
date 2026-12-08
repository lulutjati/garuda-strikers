// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by the autopilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL, autopilot } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const GOAL_LIMIT_SECONDS = 300;
const END_LIMIT_SECONDS = 420;

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it and the best result to show.
 */
export function stageShot(name, world) {
  const { state } = world;
  if (name === 'play') {
    world.reset(0);
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilot(state, 0), true);
    }
    return { screen: SCREEN_PLAY, best: '' };
  }
  if (name === 'goal') {
    world.reset(0);
    let scored = false;
    for (let index = 0; index < GOAL_LIMIT_SECONDS / STEP && !scored; index += 1) {
      const events = world.step(STEP, autopilot(state, 0), true);
      if (events & EVENT_GOAL) scored = true;
    }
    // Let the celebration run a little so the banner and confetti are mid-flight.
    for (let index = 0; index < 1.1 / STEP; index += 1) world.step(STEP, autopilot(state, 0), true);
    return { screen: SCREEN_PLAY, best: '' };
  }
  if (name === 'end') {
    world.reset(0);
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, autopilot(state, 0), true);
      if (events & EVENT_FULLTIME) break;
    }
    const best = state.phase === 'over'
      ? `Garuda ${state.score[0]}–${state.score[1]} Komodo`
      : '';
    return { screen: SCREEN_OVER, best };
  }
  world.reset(0);
  for (let index = 0; index < START_SECONDS / STEP; index += 1) {
    world.step(STEP, autopilot(state, 0), true);
  }
  return { screen: SCREEN_TITLE, best: '' };
}
