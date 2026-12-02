// Keyboard and mouse input, read in logical 1280x720 field coordinates. The ship flies
// with WASD or the arrow keys, aims at the mouse, and fires while the mouse button or
// Space is held. Edge-triggered actions (start, pause, restart, mute) are consumed once.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const CONFIRM_KEYS = new Set(['Enter', 'Space']);
const PAUSE_KEYS = new Set(['Escape', 'KeyP']);
const RESTART_KEYS = new Set(['KeyR']);
const MUTE_KEYS = new Set(['KeyM']);

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: FIELD.width / 2, y: FIELD.height / 2 - 120, down: false };

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FIELD.width / Math.max(1, rect.width);
    const scaleY = FIELD.height / Math.max(1, rect.height);
    return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onMouseMove(event) {
    const p = toField(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
  }
  function onMouseDown(event) {
    if (event.button === 0) {
      mouse.down = true;
      const p = toField(event.clientX, event.clientY);
      mouse.x = p.x;
      mouse.y = p.y;
    }
  }
  function onMouseUp(event) {
    if (event.button === 0) mouse.down = false;
  }
  function onBlur() {
    keys.clear();
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  function take(codeSet) {
    for (const code of codeSet) {
      if (pressed.has(code)) {
        pressed.delete(code);
        return true;
      }
    }
    return false;
  }

  return {
    /** Thrust axes from WASD or arrows, -1..1 each. */
    axes() {
      const x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0)
        - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      const y = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
        - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
      return { x, y };
    },
    /** Where the ship should aim, in field coordinates. */
    aim() {
      return { x: mouse.x, y: mouse.y };
    },
    /** True while the fire button or Space is held. */
    firing() {
      return mouse.down || keys.has('Space');
    },
    /** True once per press of Enter or Space. */
    confirm() {
      return take(CONFIRM_KEYS);
    },
    /** True once per press of Escape or P. */
    pause() {
      return take(PAUSE_KEYS);
    },
    /** True once per press of R. */
    restart() {
      return take(RESTART_KEYS);
    },
    /** True once per press of M. */
    mute() {
      return take(MUTE_KEYS);
    },
    /** Drop the one-shot presses (call once a frame, after the screens read them). */
    endFrame() {
      pressed.clear();
    },
  };
}
