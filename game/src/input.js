// Keyboard and mouse intents: the game reads these flags every frame, so
// the simulation never touches the DOM events itself.
export function createInput(canvas) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    nitro: false,
    // Mouse steering: while the button is held, the pointer's distance from
    // the screen centre steers the car (a mouse can drive, not just click).
    mouseDown: false,
    mouseSteer: 0,
    // Edge-triggered actions, consumed by main.js each frame.
    pressedEnter: false,
    pressedPause: false,
    pressedMute: false,
    clicked: false,
  };

  const KEYMAP = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    Space: 'nitro',
  };

  function onKeyDown(event) {
    if (event.repeat) return;
    const flag = KEYMAP[event.code];
    if (flag) {
      input[flag] = true;
      event.preventDefault();
    } else if (event.code === 'Enter') {
      input.pressedEnter = true;
      event.preventDefault();
    } else if (event.code === 'KeyP') {
      input.pressedPause = true;
    } else if (event.code === 'KeyM') {
      input.pressedMute = true;
    }
  }

  function onKeyUp(event) {
    const flag = KEYMAP[event.code];
    if (flag) input[flag] = false;
  }

  function onMouseDown(event) {
    input.mouseDown = true;
    input.clicked = true;
    updateMouseSteer(event);
  }

  function onMouseUp() {
    input.mouseDown = false;
    input.mouseSteer = 0;
  }

  function onMouseMove(event) {
    if (input.mouseDown) updateMouseSteer(event);
  }

  function updateMouseSteer(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    input.mouseSteer = Math.max(-1, Math.min(1, x * 2.4));
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return input;
}

/** Clear the one-frame actions after the frame has read them. */
export function consumePresses(input) {
  input.pressedEnter = false;
  input.pressedPause = false;
  input.pressedMute = false;
  input.clicked = false;
}
