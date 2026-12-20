// Flight model built around one idea: weight is the enemy. Every passenger,
// crate and litre of fuel raises the stall speed, weakens the climb and
// widens the turn. The numbers below are the whole game.
import { AIRCRAFT, PASSENGER_KG, CARGO_KG, FUEL_KG_PER_UNIT, TIDE_SECONDS } from './config.js';
import { islandHeightAt } from './islands-world.js';

export function aircraftOf(state) { return AIRCRAFT[state.aircraftIdx]; }

export function totalWeightKg(state) {
  return aircraftOf(state).emptyKg
    + state.passengers * PASSENGER_KG
    + state.cargo * CARGO_KG
    + (state.fuel + state.reserve) * FUEL_KG_PER_UNIT;
}

// Stall speed grows with the square root of weight, like a real wing.
// Flaps (G) buy a slower stall at the price of drag: the overloaded
// pilot's third way out, beside dropping cargo and burning reserve fuel.
export function stallSpeed(state) {
  const ac = aircraftOf(state);
  const base = ac.stallBase * Math.sqrt(totalWeightKg(state) / ac.emptyKg);
  return state.flaps ? base * 0.88 : base;
}

// Overload: the gauge is in the red and the stall is within reach of the
// airspeed. This is the moment every rescue has been building toward.
export function isOverloaded(state) {
  return weightFraction(state) > 0.8 || state.plane.speed < stallSpeed(state) + 14;
}

export function weightFraction(state) {
  const ac = aircraftOf(state);
  const maxKg = ac.emptyKg + ac.seats * PASSENGER_KG + 4 * CARGO_KG + 135 * FUEL_KG_PER_UNIT;
  return Math.min(1, totalWeightKg(state) / maxKg);
}

// How much of the runway the tide has eaten: 0 at takeoff, 1 when it drowns.
export function tideFraction(state) {
  return Math.min(1, state.time / TIDE_SECONDS);
}
export function usableRunwayLength(state) {
  return state.world.runway.length * (1 - tideFraction(state) * 0.82);
}

export function stepFlight(state, input, dt) {
  const ac = aircraftOf(state);
  const p = state.plane;
  const heavy = totalWeightKg(state) / ac.emptyKg; // 1.0 empty, ~1.9 loaded

  // Panic shift: rescued passengers are live weight. Overloaded, stalling or
  // inside a storm gate they surge to one side and the aircraft rolls itself —
  // the heavier the cabin, the harder the pilot must fight the bank.
  const scared = state.passengers > 0 && (isOverloaded(state) || state.inGate || state.stalling);
  state.panicShift = clamp((state.panicShift || 0) + (scared ? dt * 0.22 : -dt * 0.3), 0, 1);
  const panicRoll = Math.sin(state.time * 1.7) * state.panicShift * Math.min(0.45, state.passengers * 0.035);

  // Roll banks the aircraft; bank is what turns it, and weight widens the turn.
  const targetRoll = input.roll * 0.95 + panicRoll;
  p.roll += (targetRoll - p.roll) * Math.min(1, dt * 3.2);
  p.heading += Math.sin(p.roll) * ac.turn / heavy * dt * (p.speed / 90);

  // Throttle chases the lever; drag rises with weight and with climbing.
  p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  const flapDrag = state.flaps ? 18 : 0; // flaps hang in the wind
  const thrustSpeed = state.fuel > 0 ? ac.maxSpeed * (0.25 + 0.75 * p.throttle) - flapDrag : 0;
  const climbDrag = Math.max(0, p.pitch) * 55 * heavy;
  p.speed += ((thrustSpeed - climbDrag) - p.speed) * Math.min(1, dt * 0.45);
  p.speed = Math.max(0, p.speed);

  // Pitch: the stick asks, but a heavy wing answers slowly and stalls hard.
  const targetPitch = input.pitch * 0.5;
  p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 2.4 / heavy);
  const stall = stallSpeed(state);
  state.stalling = p.speed < stall && p.alt > 4;
  let climbRate = Math.sin(p.pitch) * p.speed * (ac.climb / 30) / heavy;
  if (state.stalling) climbRate -= (stall - p.speed) * 1.15; // the nose drops, the sea rises
  p.alt += climbRate * dt;
  p.verticalSpeed = climbRate;

  // Forward motion plus whatever the storm gates are doing to the air.
  p.x += Math.sin(p.heading) * p.speed * dt * 2.4 + state.windX * dt;
  p.z += -Math.cos(p.heading) * p.speed * dt * 2.4 + state.windZ * dt;
  state.windX *= Math.pow(0.35, dt); state.windZ *= Math.pow(0.35, dt);

  // Fuel burn scales with throttle and weight: heavy and fast is thirsty.
  if (state.fuel > 0) state.fuel = Math.max(0, state.fuel - dt * (0.55 + p.throttle * 1.5) * heavy * 0.62);
  state.time += dt;

  checkGroundContact(state);
}

function checkGroundContact(state) {
  const p = state.plane;
  const ground = islandHeightAt(state.world, p.x, p.z);
  if (p.alt > ground + 2) { state.airborne = true; return; }
  if (!state.airborne && state.time < 2) { p.alt = Math.max(p.alt, ground + 2); return; }

  const rw = state.world.runway;
  const along = (p.x - rw.x) * Math.sin(rw.heading) - (p.z - rw.z) * Math.cos(rw.heading);
  const across = (p.x - rw.x) * Math.cos(rw.heading) + (p.z - rw.z) * Math.sin(rw.heading);
  const usable = usableRunwayLength(state);
  const onStrip = Math.abs(across) < rw.width && along > -rw.length / 2 && along < -rw.length / 2 + usable;
  const headingErr = Math.abs(angleDiff(p.heading, rw.heading));
  const gentle = p.verticalSpeed > -16 && Math.abs(p.roll) < 0.35;

  if (onStrip && headingErr < 0.45 && p.speed < stallSpeed(state) + 46 && gentle) {
    state.mode = 'win';
    state.landingQuality = p.verticalSpeed > -7 && headingErr < 0.15 ? 'butter-smooth' : 'firm but alive';
  } else if (onStrip && headingErr >= 0.45) {
    lose(state, 'You touched down sideways across the strip and cartwheeled into the lagoon.');
  } else if (ground > 4) {
    lose(state, state.stalling
      ? 'Too heavy, too slow: the wing stalled and the island came up to meet you.'
      : 'You flew into the island. The passengers had opinions about that.');
  } else {
    lose(state, state.fuel <= 0
      ? 'Out of fuel over open sea. The tide keeps the runway; the sea keeps the plane.'
      : 'Ditched in the sea short of the strip.');
  }
}

export function lose(state, reason) {
  if (state.mode === 'fly') { state.mode = 'loss'; state.lossReason = reason; }
}

export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function headingDegrees(heading) {
  return Math.round(((heading * 180 / Math.PI) % 360 + 360) % 360);
}
