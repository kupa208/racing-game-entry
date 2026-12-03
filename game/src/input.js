// Keyboard input: a small state object the rest of the game polls each step.
// Arrows and WASD both drive; Space is the handbrake, Enter starts and
// restarts, P pauses. Nothing here knows what the keys do.

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift',
  Enter: 'confirm',
  KeyP: 'pause',
};

/** Fresh input state: held flags for driving, plus edge-triggered presses. */
export function createInput() {
  return {
    up: false, down: false, left: false, right: false, drift: false,
    pressed: { confirm: false, pause: false },
  };
}

/** Wire an input state to the window's keyboard events. Returns an unwiring function. */
export function listen(input, windowRef) {
  const onDown = (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (action === 'confirm' || action === 'pause') {
      if (!event.repeat) input.pressed[action] = true;
    } else {
      input[action] = true;
    }
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right' || action === 'drift') {
      event.preventDefault();
    }
  };
  const onUp = (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (action !== 'confirm' && action !== 'pause') input[action] = false;
  };
  windowRef.addEventListener('keydown', onDown);
  windowRef.addEventListener('keyup', onUp);
  return () => {
    windowRef.removeEventListener('keydown', onDown);
    windowRef.removeEventListener('keyup', onUp);
  };
}

/** Clear the edge-triggered presses after the game has read them for this frame. */
export function consumePresses(input) {
  input.pressed.confirm = false;
  input.pressed.pause = false;
}
