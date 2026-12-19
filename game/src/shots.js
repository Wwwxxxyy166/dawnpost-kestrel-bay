// Preset scenes for screenshots (?shot=flight|cockpit|landing|title).
// Ordinary flight states rendered by the same code as a live sortie.
import { startSortie } from './flight.js';

export function shotKindFromLocation() {
  const query = new URLSearchParams(window.location.search).get('shot');
  const hash = window.location.hash.replace('#', '');
  const kind = query || hash;
  return ['flight', 'cockpit', 'landing', 'title'].includes(kind) ? kind : null;
}

export function applyShot(state, kind) {
  if (kind === 'title') {
    state.screen = 'title';
    state.pos = { x: -260, y: 210, z: -520 };
    state.heading = 0.32; state.pitch = 0.1; state.roll = -0.28;
    state.speed = 62; state.throttle = 0.72; state.airborne = true;
    return false;
  }
  startSortie(state, kind === 'landing' ? 0 : 1);
  if (kind === 'flight') {
    // Banking toward ring 2 over the bay, ring 1 already threaded.
    state.rings[0].taken = true;
    state.nextRing = 1;
    state.combo = 1; state.bestCombo = 1; state.score = 320;
    state.pos = { x: -330, y: 218, z: 940 };
    state.heading = -0.72; state.pitch = 0.08; state.roll = -0.38;
    state.speed = 64; state.throttle = 0.78; state.fuel = 81;
    state.time = 74; state.airborne = true; state.gearDown = false;
    state.message = 'Ring 1 threaded! +120. Bank left for ring 2.';
    state.messageTimer = 9;
    return false;
  }
  if (kind === 'cockpit') {
    state.rings[0].taken = true; state.rings[1].taken = true;
    state.nextRing = 2; state.combo = 2; state.bestCombo = 2; state.score = 610;
    state.pos = { x: -180, y: 286, z: 1680 };
    state.heading = -0.25; state.pitch = 0.05; state.roll = 0.18;
    state.speed = 71; state.throttle = 0.84; state.fuel = 68;
    state.time = 118; state.airborne = true; state.gearDown = false;
    state.message = 'Ring 3 ahead — instruments lit, dawn on the water.';
    state.messageTimer = 9;
    return true;
  }
  // Landing: all rings done, on final approach to Gullstrip.
  state.rings.forEach((ring) => { ring.taken = true; });
  state.nextRing = state.rings.length;
  state.combo = 3; state.bestCombo = 5; state.score = 1240;
  state.pos = { x: 18, y: 96, z: -980 };
  state.heading = -0.03; state.pitch = -0.09; state.roll = 0.06;
  state.speed = 46; state.throttle = 0.34; state.fuel = 47;
  state.time = 201; state.airborne = true; state.gearDown = true;
  state.verticalSpeed = -2.8;
  state.message = 'All rings threaded! Gear down — land on Gullstrip.';
  state.messageTimer = 9;
  return false;
}
