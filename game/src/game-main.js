// DEADWEIGHT AIR — entry point. Wires the world, physics, rescue missions,
// input, audio and rendering into one loop, and provides deterministic
// screenshot presets (?shot=cover|gate|map|win&seed=7) that place the real
// game state in a telling moment and let the game's own renderer draw it.
import { START_CARGO, START_FUEL, RESERVE_FUEL, AIRCRAFT } from './config.js';
import { buildWorld } from './islands-world.js';
import { stepFlight, aircraftOf } from './flight-physics.js';
import { refreshRing, tryRescue, dropCargo, burnReserve, stepStormGates, say } from './missions-rescue.js';
import { createInput } from './input-controls.js';
import { createAudio } from './audio-synth.js';
import { drawSkyAndSea, drawWorld, drawStormWall, VIEW } from './render-terrain.js';
import { drawAircraft } from './render-aircraft.js';
import { drawTitle, drawHud, drawMap, drawCockpitFrame, drawEndScreen, drawMenu } from './render-hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
const audio = createAudio();

function newState() {
  const world = buildWorld(seed);
  const state = {
    world, mode: 'menu', time: 0, aircraftIdx: 4, totalRescues: 14,
    plane: { x: -650, z: 1500, alt: 130, heading: 0.25, pitch: 0.08, roll: 0, speed: 86, throttle: 0.72, verticalSpeed: 0 },
    passengers: 0, cargo: START_CARGO, fuel: START_FUEL, reserve: RESERVE_FUEL,
    rescued: 0, droppedCargo: 0, gatesThreaded: 0, score: 0, damage: 0,
    windX: 0, windZ: 0, shake: 0, stalling: false, inGate: false, airborne: true, flaps: false,
    message: '', messageUntil: 0, ring: null, cockpit: false, lossReason: '', landingQuality: '',
    planeScreen: { x: 560, y: 452, scale: 1.02 },
  };
  refreshRing(state);
  return state;
}

let state = newState();

// ---- deterministic screenshot presets: real state, real renderer ----
function applyShotPreset(name) {
  state = newState();
  const p = state.plane;
  if (name === 'cover') {
    // Heavy with seven passengers, banking toward the gold ring with the
    // sinking runway beyond it and the storm wall closing in behind.
    state.mode = 'fly'; state.time = 196;
    p.x = -480; p.z = 40; p.alt = 430; p.heading = 0.30; p.roll = 0.52; p.pitch = 0.05;
    p.speed = 82; p.throttle = 0.9; p.verticalSpeed = -7; // sinking under the load
    state.passengers = 8; state.rescued = 8; state.cargo = 3; state.fuel = 58; state.reserve = 20;
    state.panicShift = 0.85; // live weight surging: the bank is not all pilot
    state.score = 8000;
    state.world.islands[1].waiting = 3;
    refreshRing(state);
    state.ring = { island: state.world.islands[1], x: -260, z: -820, alt: 300, radius: 95 };
    state.planeScreen = { x: 372, y: 412, scale: 1.16 };
    say(state, 'FULL: 8 aboard and sinking — 3 still waiting at the ring ahead.');
    state.messageUntil = state.time + 99;
  } else if (name === 'gate') {
    // Cockpit view threading the storm gate that guards the runway approach.
    state.mode = 'fly'; state.time = 150; state.cockpit = true;
    p.x = 380; p.z = -820; p.alt = 300; p.heading = 0.51; p.roll = -0.18; p.pitch = 0.02;
    p.speed = 96; p.throttle = 0.8;
    state.passengers = 4; state.rescued = 4; state.cargo = 2; state.fuel = 58; state.reserve = 20;
    state.score = 4150; state.inGate = true; state.shake = 0.4;
    refreshRing(state);
    say(state, 'Storm gate ahead — thread the gold eye or take the shear.');
    state.messageUntil = state.time + 99;
  } else if (name === 'map') {
    state.mode = 'map'; state.time = 210;
    p.x = -120; p.z = -420; p.heading = 0.4; p.alt = 460; p.speed = 92;
    state.passengers = 5; state.rescued = 6; state.cargo = 2; state.fuel = 41; state.reserve = 8;
    state.gatesThreaded = 3; state.score = 6450;
    state.world.gates[2].threaded = true; state.world.gates[5].threaded = true; state.world.gates[9].threaded = true;
    state.world.islands[4].waiting = 0; state.world.islands[8].waiting = 0;
    refreshRing(state);
  } else if (name === 'win') {
    // Parked on the still-dry end of the runway, score on the board.
    state.mode = 'win'; state.time = 288;
    p.x = 900; p.z = -1560; p.alt = 150; p.heading = 0.02; p.roll = 0; p.pitch = 0;
    p.speed = 0; p.throttle = 0;
    state.passengers = 8; state.rescued = 11; state.cargo = 2; state.droppedCargo = 2;
    state.fuel = 14; state.reserve = 0; state.gatesThreaded = 4;
    state.score = 11 * 1000 + 4 * 150 - 2 * 250;
    state.landingQuality = 'butter-smooth';
    state.planeScreen = { x: 640, y: 500, scale: 0.9 };
    refreshRing(state);
    state.ring = null; // delivered: no next ring hangs over the end screen
  }
}

const input = createInput(canvas, {
  onGesture: () => audio.ensureStarted(),
  onKey(key) {
    if (key === 'enter' && state.mode === 'menu') { state.mode = 'fly'; say(state, 'Airborne! Gold ring = next rescue. SPACE through the ring.'); }
    else if (key === 'r') { const keep = state.aircraftIdx; state = newState(); state.aircraftIdx = keep; state.mode = 'fly'; }
    else if (key === 'p' && (state.mode === 'fly' || state.mode === 'pause')) state.mode = state.mode === 'fly' ? 'pause' : 'fly';
    else if (key === 'm' && (state.mode === 'fly' || state.mode === 'map')) state.mode = state.mode === 'fly' ? 'map' : 'fly';
    else if (key === 'c') state.cockpit = !state.cockpit;
    else if (state.mode === 'fly' && key === ' ') tryRescue(state, audio);
    else if (state.mode === 'fly' && key === 'x') dropCargo(state, audio);
    else if (state.mode === 'fly' && key === 'f') burnReserve(state, audio);
    else if (state.mode === 'fly' && key === 'g') {
      state.flaps = !state.flaps;
      say(state, state.flaps ? 'Flaps down: stall speed drops, drag rises.' : 'Flaps up: clean wing, faster stall.');
    }
    else if (/^[1-9]$/.test(key) || key === '0' || key === '-' || key === '=') {
      const idx = key === '0' ? 9 : key === '-' ? 10 : key === '=' ? 11 : Number(key) - 1;
      if (state.totalRescues + state.rescued >= AIRCRAFT[idx].unlockRescues) {
        state.aircraftIdx = idx;
        say(state, `${AIRCRAFT[idx].name} selected: ${AIRCRAFT[idx].seats} seats, stall ${AIRCRAFT[idx].stallBase} kt empty.`);
      } else {
        say(state, `${AIRCRAFT[idx].name} unlocks at ${AIRCRAFT[idx].unlockRescues} total rescues.`);
      }
    }
  },
});

function render() {
  ctx.save();
  if (state.shake > 0.02) {
    ctx.translate((Math.random() - 0.5) * state.shake * 14, (Math.random() - 0.5) * state.shake * 10);
    state.shake *= 0.88;
  }
  if (state.mode === 'map') { drawMap(ctx, state); ctx.restore(); return; }
  drawSkyAndSea(ctx, state);
  drawWorld(ctx, state);
  if (shot === 'cover') drawStormWall(ctx, state);
  if (state.cockpit) {
    drawCockpitFrame(ctx, state);
  } else {
    const s = state.planeScreen;
    drawAircraft(ctx, state, s.x, s.y, s.scale);
  }
  ctx.restore();
  if (state.mode !== 'win' && state.mode !== 'loss') drawTitle(ctx, shot === 'cover' || state.mode === 'menu');
  if (state.mode === 'menu') drawMenu(ctx, state);
  else if (state.mode === 'win' || state.mode === 'loss') { drawEndScreen(ctx, state); }
  else {
    drawHud(ctx, state, { cockpit: state.cockpit });
    if (state.mode === 'pause') {
      ctx.fillStyle = 'rgba(8,12,28,0.55)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
      ctx.font = '900 54px system-ui, sans-serif';
      ctx.fillText('PAUSED — P to resume', VIEW.w / 2, VIEW.h / 2);
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot && state.mode === 'fly') {
    stepFlight(state, input.read(), dt);
    stepStormGates(state, audio);
    if (state.mode === 'win') audio.fanfare();
  } else if (shot) {
    state.time += dt * 0.25; // gentle life in presets, positions stay put
  }
  audio.update(state);
  render();
  requestAnimationFrame(frame);
}

if (shot) applyShotPreset(shot);
render();
requestAnimationFrame(frame);
