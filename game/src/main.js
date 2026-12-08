// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages
// that scene instead of running the loop, paints it several times so the
// confetti and banner settle, and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { autopilot, createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICKOFF, EVENT_SAVE, EVENT_SHOT, EVENT_TACKLE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { sound } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** Frames a staged screenshot paints before it is declared ready. */
const SHOT_PAINTS = 45;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
// A handle for play-testing (and for anyone poking at the game from the console).
window.__game = world;

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, 1 / 60);
    painted += 1;
    if (painted < SHOT_PAINTS) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    sound.unlock();
    sound.click();
    world.reset(0);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Garuda versus Komodo, two minutes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const s = world.state;
    const line = `Garuda ${s.score[0]}–${s.score[1]} Komodo`;
    if (s.result === 'win') saveBest(line);
    else if (!best) saveBest(line);
    best = readBest();
    sound.whistle(true);
    announce(`Full time. ${line}. ${s.result === 'win' ? 'Garuda win!' : s.result === 'loss' ? 'Komodo win.' : 'A draw.'}`);
  }

  function react(events) {
    if (events & EVENT_GOAL) {
      sound.goal();
      const s = world.state;
      announce(`Goal! ${s.score[0]}–${s.score[1]}.`);
    }
    if (events & EVENT_SHOT) sound.kick();
    if (events & EVENT_SAVE) sound.save();
    if (events & EVENT_TACKLE) sound.click();
    if (events & EVENT_KICKOFF) sound.whistle(false);
    if (events & EVENT_FULLTIME) endGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      // The press/click that started the game must not also shoot on the
      // first frame of play: swallow it and any click point it left behind.
      input.takeClick();
      return actions & ~ACTION_CONFIRM;
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      input.takeClick();
      return actions & ~(ACTION_PAUSE | ACTION_CONFIRM);
    }
    return actions;
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      // The demo match plays itself behind the title.
      world.step(STEP, null, true);
      return;
    }
    const move = input.move();
    const click = input.takeClick();
    const drive = {
      mx: move.mx, my: move.my, sprint: move.sprint,
      shoot: !!(actions & ACTION_CONFIRM), click,
    };
    const events = world.step(STEP, drive, false);
    react(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, 1 / 60);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Garuda Strikers. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
