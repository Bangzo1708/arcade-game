// Keyboard + mouse input for EMBERFALL. WASD or the arrow keys move the
// Warden, the mouse aims the lantern, and holding Space, Z or the mouse
// button fires ember bolts. Enter or a click confirms (start / restart),
// R restarts at once, P pauses, M mutes. The game reads one plain object
// per frame, so the world never touches the DOM itself.
const MOVE_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function makeInput(canvas, hooks) {
  const state = {
    up: false, down: false, left: false, right: false,
    fire: false, mouseDown: false, mouseActive: false,
    mouseX: 640, mouseY: 360,
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  window.addEventListener('keydown', (event) => {
    const dir = MOVE_KEYS[event.code];
    if (dir) {
      state[dir] = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'Space' || event.code === 'KeyZ') {
      state.fire = true;
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'Enter') hooks.onConfirm();
    else if (event.code === 'KeyR') hooks.onRestart();
    else if (event.code === 'KeyP') hooks.onPause();
    else if (event.code === 'KeyM') hooks.onMute();
  });

  window.addEventListener('keyup', (event) => {
    const dir = MOVE_KEYS[event.code];
    if (dir) state[dir] = false;
    if (event.code === 'Space' || event.code === 'KeyZ') state.fire = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.mouseActive = true;
  });

  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPoint(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.mouseActive = true;
    state.mouseDown = true;
    if (event.button === 0) hooks.onConfirm();
  });

  window.addEventListener('mouseup', () => {
    state.mouseDown = false;
  });

  // A click anywhere on the page also counts as a confirm, so the title
  // screen starts even when the pointer is off the canvas.
  window.addEventListener('blur', () => {
    state.up = state.down = state.left = state.right = false;
    state.fire = false;
    state.mouseDown = false;
  });

  return state;
}
