// Keyboard + mouse input. Arrows/WASD fly, Space/Z fire, mouse steers and
// clicks fire. Enter starts, R restarts after game over, P pauses, M mutes.
// The returned object is the single input state world.js reads each frame.
export function makeInput(canvas, hooks) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false,
    mouseX: 640,
    mouseY: 360,
    mouseActive: false,
    mouseDown: false,
  };

  const keyMap = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'fire', KeyZ: 'fire',
  };

  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (e) => {
    const mapped = keyMap[e.code];
    if (mapped) {
      input[mapped] = true;
      e.preventDefault();
      return;
    }
    if (e.code === 'Enter') hooks.onConfirm();
    else if (e.code === 'KeyR') hooks.onRestart();
    else if (e.code === 'KeyP') hooks.onPause();
    else if (e.code === 'KeyM') hooks.onMute();
  });

  window.addEventListener('keyup', (e) => {
    const mapped = keyMap[e.code];
    if (mapped) input[mapped] = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const p = canvasPos(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseActive = true;
  });

  canvas.addEventListener('mousedown', (e) => {
    const p = canvasPos(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseActive = true;
    input.mouseDown = true;
    hooks.onConfirm();
  });

  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });

  // Keep keys from sticking when the window loses focus.
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.fire = false;
    input.mouseDown = false;
  });

  return input;
}
