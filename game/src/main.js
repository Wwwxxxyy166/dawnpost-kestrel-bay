// Dawnpost entry point: game loop, screen flow and camera choice.
import { VIEW } from './config.js';
import { newFlight, startSortie, updateFlight } from './flight.js';
import { drawCockpitPanel, drawDebrief, drawHud, drawTitle } from './hud.js';
import { makeInput } from './input.js';
import { renderScene } from './render.js';
import { applyShot, shotKindFromLocation } from './shots.js';
import { crashSound, engineSound, ensureAudio, ringChime, stallBeep, touchdownSound } from './sound.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);
const state = newFlight(0);
let cockpit = false;
let lastRings = 0;
let lastScreen = state.screen;
let stallTimer = 0;

const shot = shotKindFromLocation();
if (shot) cockpit = applyShot(state, shot);

function handleKeys() {
  const pressed = input.consumePressed();
  if (pressed.size) ensureAudio();
  for (const code of pressed) {
    if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
      const index = Number(code.slice(-1)) - 1;
      if (state.screen === 'flying') startSortie(state, index);
      else { Object.assign(state, newFlight(index)); }
    }
    if (code === 'Enter' || code === 'Space' || code === 'Click') {
      if (state.screen === 'title' || state.screen === 'won' || state.screen === 'lost') {
        startSortie(state, state.sortieIndex);
      }
    }
    if (code === 'KeyR' && state.screen === 'flying') startSortie(state, state.sortieIndex);
    if (code === 'KeyP' && state.screen === 'flying') state.paused = !state.paused;
  }
  if (input.toggleCamera) { cockpit = !cockpit; input.toggleCamera = false; }
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  const time = now / 1000;
  handleKeys();
  if (!shot && !state.paused) updateFlight(state, input.poll(), dt);
  state.ringFlash = Math.max(0, (state.ringFlash || 0) - dt * 1.8);

  if (state.nextRing > lastRings) ringChime(state.combo);
  lastRings = state.nextRing;
  if (state.screen !== lastScreen) {
    if (state.screen === 'won') touchdownSound();
    if (state.screen === 'lost') crashSound();
    lastScreen = state.screen;
  }
  stallTimer -= dt;
  if (state.airborne && state.speed < 30 && state.screen === 'flying' && stallTimer <= 0) {
    stallBeep();
    stallTimer = 0.7;
  }
  engineSound(state.throttle, state.speed, state.screen === 'flying');

  renderScene(ctx, state, shot ? 12.5 : time, cockpit);
  if (cockpit && state.screen !== 'title') drawCockpitPanel(ctx, state);
  if (state.screen === 'flying' || shot === 'flight' || shot === 'cockpit' || shot === 'landing') {
    drawHud(ctx, state, cockpit);
  }
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'won' || state.screen === 'lost') drawDebrief(ctx, state);
  if (state.paused) {
    ctx.fillStyle = 'rgba(10,20,30,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#fff6e3';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P', VIEW.width / 2, VIEW.height / 2);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
