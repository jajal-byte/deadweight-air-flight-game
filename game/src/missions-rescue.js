// The rescue loop: a gold ring hangs over the next island with people waiting.
// Fly through it and press Space to winch one person up — and get heavier.
// Cargo can be dropped (X) and reserve fuel burned off (F): both buy lightness
// at a price, which is the decision the whole game keeps asking.
import { SCORE } from './config.js';
import { nearestWaitingIsland } from './islands-world.js';
import { aircraftOf } from './flight-physics.js';

export function refreshRing(state) {
  const isl = nearestWaitingIsland(state.world, state.plane.x, state.plane.z);
  state.ring = isl ? { island: isl, x: isl.x, z: isl.z, alt: isl.height + 150, radius: 95 } : null;
  return state.ring;
}

export function ringDistance(state) {
  if (!state.ring) return Infinity;
  const p = state.plane;
  return Math.hypot(state.ring.x - p.x, state.ring.z - p.z, (state.ring.alt - p.alt) * 1.6);
}

export function tryRescue(state, audio) {
  const ac = aircraftOf(state);
  if (!state.ring) { say(state, 'No one left waiting — get to the sinking runway!'); return; }
  if (ringDistance(state) > state.ring.radius + 40) {
    say(state, `Too far from the ring over ${state.ring.island.name} — fly through the gold ring, then SPACE.`);
    return;
  }
  if (state.passengers >= ac.seats) {
    say(state, `${ac.name} is full (${ac.seats} seats). Land, or drop cargo to stay airborne.`);
    return;
  }
  state.ring.island.waiting -= 1;
  state.ring.island.rescuedHere += 1;
  state.passengers += 1;
  state.rescued += 1;
  state.score += SCORE.passenger;
  audio.chime();
  say(state, `+1 passenger aboard (${state.passengers}/${ac.seats}). Heavier now — watch the stall speed.`);
  refreshRing(state);
}

export function dropCargo(state, audio) {
  if (state.cargo <= 0) { say(state, 'No cargo left to drop.'); return; }
  state.cargo -= 1;
  state.droppedCargo += 1;
  state.score += SCORE.cargoDropped;
  audio.thud();
  say(state, `Cargo away (-140 kg, ${SCORE.cargoDropped} pts). The wing breathes again.`);
}

export function burnReserve(state, audio) {
  if (state.reserve <= 0) { say(state, 'Reserve tank already empty.'); return; }
  const burned = Math.min(12, state.reserve);
  state.reserve -= burned;
  state.fuel += burned * 0.35; // most of it is simply dumped/burned off for lightness
  audio.whoosh();
  say(state, `Burned off reserve fuel: lighter, but range is gone.`);
}

// Storm gates: crossing the pillar shoves the aircraft; the calm gold eye pays.
export function stepStormGates(state, audio) {
  const p = state.plane;
  state.inGate = false;
  for (const gate of state.world.gates) {
    const d = Math.hypot(gate.x - p.x, gate.z - p.z);
    if (d > gate.radius) continue;
    state.inGate = true;
    const eye = d < gate.radius * 0.32;
    if (eye && !gate.threaded) {
      gate.threaded = true;
      state.gatesThreaded += 1;
      state.score += SCORE.gateThreaded;
      audio.chime();
      say(state, `Threaded the storm eye (+${SCORE.gateThreaded}). The wind let go for a second.`);
    }
    if (!eye) {
      // Wind shear: a sideways shove plus a shake the renderer reads.
      state.windX += Math.cos(p.heading) * gate.wind * 0.09;
      state.windZ += Math.sin(p.heading) * gate.wind * 0.09;
      state.shake = Math.min(1, state.shake + 0.08);
      if (Math.random() < 0.012) {
        state.damage = Math.min(100, state.damage + 4);
        say(state, 'Storm shear is tearing at the airframe!');
      }
    }
  }
  if (state.damage >= 100 && state.mode === 'fly') {
    state.mode = 'loss';
    state.lossReason = 'The storm gates shook the airframe apart. Weight was not the only enemy.';
  }
}

export function finalScore(state) {
  const cargoBonus = state.mode === 'win' ? state.cargo * SCORE.cargoKept : 0;
  const landingBonus = state.mode === 'win' && state.landingQuality === 'butter-smooth' ? SCORE.smoothLanding : 0;
  return state.score + cargoBonus + landingBonus;
}

export function say(state, text) {
  state.message = text;
  state.messageUntil = state.time + 4.5;
}
