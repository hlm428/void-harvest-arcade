// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the field. ?shot=cover|comet|storm|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, seed);
const input = createInput(canvas);
const audio = createAudio();

let screen = 'title';
let best = world.readBest();

function setScreen(next) {
  screen = next;
  world.state.mode = next;
}

function announce(message) {
  status.textContent = message;
}

function startGame() {
  audio.unlock();
  world.reset();
  setScreen('play');
  announce('Playing. 3 lives. Harvest the stardust.');
}

function endGame() {
  setScreen('over');
  if (world.state.finalScore > best) {
    best = world.state.finalScore;
    world.saveBest(best);
  }
  audio.over();
  announce(`Game over. Final score ${world.state.finalScore}. Best ${best}. Press R to fly again.`);
}

function playEvents(events) {
  for (const event of events) {
    if (event === 'shoot') audio.shoot();
    else if (event === 'pickup') audio.pickup(world.state.combo);
    else if (event === 'shatter-big') audio.shatter(true);
    else if (event === 'shatter-small') audio.shatter(false);
    else if (event === 'hit') {
      audio.hit();
      announce(`Hit! ${world.state.lives} ${world.state.lives === 1 ? 'life' : 'lives'} left.`);
    } else if (event === 'comet') {
      audio.comet();
      announce('Golden comet down! Plus 500.');
    } else if (event === 'wave') {
      audio.wave();
      announce(`Wave ${world.state.wave} clear.`);
    } else if (event === 'over') endGame();
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  setScreen(scene.screen);
  best = scene.best;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, screen, best, input.aim());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;

    if (input.mute()) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }

    if (screen === 'title') {
      if (input.confirm()) {
        audio.click();
        startGame();
      }
    } else if (screen === 'play') {
      if (input.pause()) {
        setScreen('paused');
        announce('Paused.');
      } else {
        accumulator += elapsed;
        while (accumulator >= STEP) {
          accumulator -= STEP;
          const events = world.update(STEP, input);
          playEvents(events);
          if (screen !== 'play') break;
        }
      }
    } else if (screen === 'paused') {
      if (input.pause() || input.confirm()) {
        setScreen('play');
        announce('Playing.');
      }
    } else if (screen === 'over') {
      if (input.restart() || input.confirm()) {
        audio.click();
        startGame();
      }
    }

    renderer.draw(world.state, screen, best, input.aim());
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// The live game, and the handle the play-test drives.
window.__game = { Game: world };

if (shot) runShot(shot);
else runGame();
