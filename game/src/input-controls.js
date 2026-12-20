// Keyboard + mouse. Arrows/WASD pitch and roll, Shift/Ctrl (or +/-) throttle,
// mouse position steers when held over the canvas, and one key per decision:
// SPACE rescue, X drop cargo, F burn reserve, M map, C cockpit, P pause,
// R restart, 1-9/0/-/= pick an unlocked aircraft.
export function createInput(canvas, callbacks) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (!keys.has(key)) callbacks.onKey(key);
    keys.add(key);
    callbacks.onGesture();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.active = false; });
  canvas.addEventListener('mousedown', () => { callbacks.onGesture(); callbacks.onKey(' '); });

  function read() {
    let pitch = 0, roll = 0, throttleDelta = 0;
    if (keys.has('arrowup') || keys.has('w')) pitch += 1;
    if (keys.has('arrowdown') || keys.has('s')) pitch -= 1;
    if (keys.has('arrowleft') || keys.has('a')) roll -= 1;
    if (keys.has('arrowright') || keys.has('d')) roll += 1;
    if (keys.has('shift') || keys.has('+') || keys.has('=')) throttleDelta += 1;
    if (keys.has('control') || keys.has('-') || keys.has('_')) throttleDelta -= 1;
    if (mouse.active && pitch === 0 && roll === 0) {
      roll = Math.max(-1, Math.min(1, mouse.x * 1.4));
      pitch = Math.max(-1, Math.min(1, -mouse.y * 1.2));
      if (Math.abs(roll) < 0.08) roll = 0;
      if (Math.abs(pitch) < 0.08) pitch = 0;
    }
    return { pitch, roll, throttleDelta };
  }
  return { read };
}
