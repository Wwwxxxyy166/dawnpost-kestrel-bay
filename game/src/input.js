// Keyboard and mouse: arrows/WASD fly, wheel throttles, C swaps camera.
export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    pitch: 0, roll: 0, throttleUp: false, throttleDown: false,
    wheel: 0, toggleGear: false, toggleCamera: false,
    mouseX: 0, mouseY: 0, mouseActive: false, pressed: new Set(),
  };
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    keys.add(event.code);
    if (event.code === 'KeyG') input.toggleGear = true;
    if (event.code === 'KeyC') input.toggleCamera = true;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    input.mouseActive = true;
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    input.wheel += event.deltaY < 0 ? 1 : -1;
  }, { passive: false });
  canvas.addEventListener('click', () => input.pressed.add('Click'));

  input.poll = () => {
    const up = keys.has('ArrowUp');
    const down = keys.has('ArrowDown');
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    input.pitch = (up ? 1 : 0) - (down ? 1 : 0);
    input.roll = (right ? 1 : 0) - (left ? 1 : 0);
    if (input.mouseActive && Math.abs(input.mouseX) > 0.12 && !left && !right) {
      input.roll = Math.max(-1, Math.min(1, input.mouseX * 1.4));
    }
    if (input.mouseActive && Math.abs(input.mouseY) > 0.18 && !up && !down) {
      input.pitch = Math.max(-1, Math.min(1, -input.mouseY * 1.2));
    }
    input.throttleUp = keys.has('KeyW') || keys.has('ShiftLeft') || keys.has('ShiftRight');
    input.throttleDown = keys.has('KeyS') || keys.has('ControlLeft') || keys.has('ControlRight');
    return input;
  };
  input.consumePressed = () => {
    const pressed = new Set(input.pressed);
    input.pressed.clear();
    return pressed;
  };
  return input;
}
