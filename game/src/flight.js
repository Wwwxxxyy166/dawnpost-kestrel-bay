// Flight model: throttle, pitch, roll-to-turn, stall, wind, fuel, damage,
// ring scoring and landing judgement. Arcade-honest, not a simulator.
import { PLANE, SORTIES, clamp, wrapAngle } from './config.js';
import { RUNWAY, isOverRunway, makeRings, terrainHeight } from './world.js';

export function newFlight(sortieIndex = 0) {
  const sortie = SORTIES[sortieIndex];
  return {
    screen: 'title', sortieIndex, sortie,
    pos: { x: 0, y: RUNWAY.elev + 2, z: RUNWAY.z - 230 },
    heading: 0, pitch: 0, roll: 0, speed: 0, throttle: 0,
    verticalSpeed: 0, airborne: false, gearDown: true,
    fuel: sortie.fuel, damage: 0, score: 0, time: 0,
    rings: makeRings(sortie.rings), nextRing: 0,
    message: 'Throttle up with W / Shift. Rotate at 38 m/s.',
    messageTimer: 6, outcome: null, gust: 0, stallWarned: false,
    parcels: sortie.rings, bestCombo: 0, combo: 0, comboTimer: 0,
  };
}

export function startSortie(state, sortieIndex) {
  const fresh = newFlight(sortieIndex);
  fresh.screen = 'flying';
  Object.assign(state, fresh);
  return state;
}

function say(state, text, seconds = 4) {
  state.message = text;
  state.messageTimer = seconds;
}

export function updateFlight(state, input, dt) {
  if (state.screen !== 'flying') return;
  state.time += dt;
  state.messageTimer = Math.max(0, state.messageTimer - dt);
  state.comboTimer = Math.max(0, state.comboTimer - dt);
  if (state.comboTimer === 0) state.combo = 0;

  // Throttle: W/S and Shift/Ctrl, mouse wheel handled in input.
  if (input.throttleUp) state.throttle = clamp(state.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) state.throttle = clamp(state.throttle - dt * 0.7, 0, 1);
  if (input.wheel) {
    state.throttle = clamp(state.throttle + input.wheel * 0.08, 0, 1);
    input.wheel = 0;
  }
  if (input.toggleGear) { state.gearDown = !state.gearDown; input.toggleGear = false; }

  const authority = clamp(state.speed / PLANE.cruise, 0.25, 1.15);
  const pitchTarget = input.pitch * PLANE.maxPitch;
  const rollTarget = input.roll * PLANE.maxRoll;
  state.pitch += (pitchTarget - state.pitch) * Math.min(1, dt * 3.2);
  state.roll += (rollTarget - state.roll) * Math.min(1, dt * 4.2);

  // Engine, drag, gravity along the flight path, gear drag.
  const thrust = state.throttle * 26 * (state.fuel > 0 ? 1 : 0);
  const drag = 0.0038 * state.speed * state.speed + (state.gearDown ? 1.6 : 0);
  const gravity = Math.sin(state.pitch) * 17;
  state.speed = clamp(state.speed + (thrust - drag - gravity) * dt, 0, PLANE.maxSpeed);
  state.fuel = Math.max(0, state.fuel - state.throttle * PLANE.fuelBurn * dt
    * (state.sortie.id === 3 ? 1.25 : 1));

  // Bank turns the aircraft; crosswind pushes it sideways.
  state.gust = state.sortie.wind * Math.sin(state.time * 0.7)
    + state.sortie.wind * 0.5 * Math.sin(state.time * 1.9 + 2);
  if (state.airborne) {
    state.heading += Math.sin(state.roll) * PLANE.turnRate * authority * dt;
  }

  const climb = Math.sin(state.pitch) * state.speed;
  const stall = state.airborne && state.speed < PLANE.stallSpeed;
  state.verticalSpeed = climb - (stall ? (PLANE.stallSpeed - state.speed) * 0.9 : 0);
  if (stall && !state.stallWarned) {
    say(state, 'STALL — nose down, add throttle!', 3);
    state.stallWarned = true;
  }
  if (!stall) state.stallWarned = false;

  const ground = terrainHeight(state.pos.x, state.pos.z);
  const wasAirborne = state.airborne;
  state.pos.x += Math.sin(state.heading) * state.speed * dt + state.gust * dt * 0.55;
  state.pos.z += Math.cos(state.heading) * state.speed * dt;
  state.pos.y += state.verticalSpeed * dt;

  // Takeoff and landing on Gullstrip.
  const floorY = Math.max(ground, 0) + 2;
  if (!wasAirborne) {
    state.pos.y = floorY;
    if (state.speed > 38 && state.pitch > 0.08) {
      state.airborne = true;
      say(state, 'Airborne. Follow the amber arrow to ring 1.');
    } else if (!isOverRunway(state.pos.x, state.pos.z) && state.speed > 12) {
      state.damage = Math.min(100, state.damage + dt * 22);
      say(state, 'Rough ground! Stay on the runway.', 2);
    }
  } else if (state.pos.y <= floorY) {
    state.pos.y = floorY;
    landOrCrash(state, ground);
  }

  checkRings(state);
  if (state.fuel <= 0 && state.airborne) say(state, 'Fuel empty — glide her home!', 3);
  if (state.damage >= 100) finish(state, false, 'The Dawnpost is wrecked. The parcels swim home.');
}

function landOrCrash(state, ground) {
  const onRunway = isOverRunway(state.pos.x, state.pos.z);
  const sink = -state.verticalSpeed;
  const headingErr = Math.abs(wrapAngle(state.heading)) ;
  const aligned = headingErr < 0.35 || Math.abs(headingErr - Math.PI) < 0.35;
  if (ground < 1) {
    finish(state, false, 'Ditched in Kestrel Bay. The lighthouse keeper rows out, sighing.');
    return;
  }
  if (!state.gearDown) {
    state.damage = Math.min(100, state.damage + 55);
    finish(state, false, 'Belly landing! Gear was up — the postmaster is not pleased.');
    return;
  }
  if (sink > 9 || Math.abs(state.roll) > 0.55) {
    finish(state, false, 'Hard arrival. The airframe folds like a letter.');
    return;
  }
  if (onRunway && aligned && state.speed < 62) {
    state.airborne = false;
    state.pitch = 0; state.roll = 0;
    const ringsDone = state.nextRing >= state.rings.length;
    const gentle = sink < 3.5;
    state.score += gentle ? 250 : 140;
    if (ringsDone) {
      const timeBonus = Math.max(0, Math.round((state.sortie.par - state.time) * 4));
      const fuelBonus = Math.round(state.fuel * 3);
      const hullBonus = Math.round((100 - state.damage) * 2);
      state.score += timeBonus + fuelBonus + hullBonus;
      finish(state, true,
        `Delivered! Time bonus ${timeBonus}, fuel ${fuelBonus}, hull ${hullBonus}.`);
    } else {
      say(state, 'Touchdown. Not done yet — throttle up and finish the rings!');
      state.throttle = Math.max(state.throttle, 0.25);
    }
  } else if (onRunway) {
    state.damage = Math.min(100, state.damage + 30);
    finish(state, false, 'Ran off Gullstrip sideways. Straighten up next dawn.');
  } else {
    state.damage = Math.min(100, state.damage + 45);
    finish(state, false, 'Forced landing in the heather. Parcels intact, pride dented.');
  }
}

function checkRings(state) {
  const ring = state.rings[state.nextRing];
  if (!ring || !state.airborne) return;
  const d = Math.hypot(state.pos.x - ring.x, state.pos.y - ring.y, state.pos.z - ring.z);
  if (d < ring.radius) {
    ring.taken = true;
    state.nextRing += 1;
    state.combo += 1;
    state.comboTimer = 14;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const points = (ring.low ? 200 : 120) + (state.combo - 1) * 30;
    state.score += points;
    if (state.nextRing >= state.rings.length) {
      say(state, `All rings threaded! +${points}. Now land on Gullstrip.`, 6);
    } else {
      say(state, `Ring ${ring.id} threaded! +${points}${ring.low ? ' (low ring, double)' : ''}.`, 4);
    }
    state.ringFlash = 1;
  }
}

function finish(state, won, text) {
  if (state.screen !== 'flying') return;
  state.screen = won ? 'won' : 'lost';
  state.outcome = text;
  state.throttle = 0;
}

export function targetInfo(state) {
  const ring = state.rings[state.nextRing];
  const target = ring || { x: RUNWAY.x, y: RUNWAY.elev + 20, z: RUNWAY.z };
  const dx = target.x - state.pos.x, dz = target.z - state.pos.z;
  const bearing = Math.atan2(dx, dz);
  return {
    ring, bearing,
    relative: wrapAngle(bearing - state.heading),
    distance: Math.hypot(dx, dz),
    altitudeDelta: target.y - state.pos.y,
  };
}
