// HUD, title, map, cockpit instruments and end screens. The HUD's job is to
// make the mechanic readable at thumbnail size: big ALT/SPD/HDG numbers, a
// WEIGHT gauge filling red, and a STALL warning that creeps closer with
// every passenger taken aboard.
import { AIRCRAFT, COLOURS, SCORE } from './config.js';
import { aircraftOf, stallSpeed, totalWeightKg, weightFraction, headingDegrees, tideFraction, usableRunwayLength, isOverloaded } from './flight-physics.js';
import { ringDistance, finalScore } from './missions-rescue.js';
import { label, VIEW } from './render-terrain.js';

export function drawTitle(ctx, big) {
  ctx.textAlign = 'center';
  ctx.font = `900 ${big ? 64 : 40}px system-ui, sans-serif`;
  ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(10,14,28,0.8)';
  ctx.strokeText('DEADWEIGHT AIR', VIEW.w / 2, big ? 74 : 52);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('DEADWEIGHT AIR', VIEW.w / 2, big ? 74 : 52);
  ctx.font = `700 ${big ? 25 : 19}px system-ui, sans-serif`;
  const sub = 'every rescue makes you heavier: 24 islands, 18 storm gates, 9 aircraft, 1 sinking runway';
  ctx.lineWidth = 5; ctx.strokeText(sub, VIEW.w / 2, big ? 112 : 82);
  ctx.fillStyle = '#ffe08a';
  ctx.fillText(sub, VIEW.w / 2, big ? 112 : 82);
}

export function drawHud(ctx, state, opts = {}) {
  const p = state.plane;
  const ac = aircraftOf(state);
  // Bottom instrument bar (hidden in cockpit view, gauges replace it).
  if (!opts.cockpit) {
  panel(ctx, 24, VIEW.h - 118, VIEW.w - 48, 96, 18);
  instrument(ctx, 'ALT', `${Math.max(0, Math.round(p.alt))} ft`, 118, VIEW.h - 74);
  // Vertical speed: the load made visible, red when she sinks.
  const vsFpm = Math.round((p.verticalSpeed || 0) * 60);
  ctx.textAlign = 'center'; ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillStyle = vsFpm < -120 ? COLOURS.danger : '#9fb4d8';
  ctx.fillText(`${vsFpm < 0 ? '▼' : '▲'} ${Math.abs(vsFpm)} ft/min`, 118, VIEW.h - 30);
  instrument(ctx, 'SPD', `${Math.round(p.speed)} kt`, 282, VIEW.h - 74);
  instrument(ctx, 'HDG', `${String(headingDegrees(p.heading)).padStart(3, '0')}°`, 446, VIEW.h - 74);
  instrument(ctx, 'FUEL', `${Math.round(state.fuel)}${state.reserve > 0 ? ` +${Math.round(state.reserve)}R` : ''}`, 610, VIEW.h - 74,
    state.fuel < 18 ? COLOURS.danger : '#ffffff');

  // WEIGHT gauge: the heart of the game, red as it fills.
  const gx = 742, gy = VIEW.h - 94, gw = 356, gh = 30;
  ctx.textAlign = 'left'; ctx.font = '900 22px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText(`WEIGHT ${Math.round(totalWeightKg(state)).toLocaleString('en-US')} kg${state.flaps ? ' · FLAPS' : ''}`, gx, gy - 10);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, gx, gy, gw, gh, 8); ctx.fill();
  const frac = weightFraction(state);
  ctx.fillStyle = frac > 0.82 ? COLOURS.danger : frac > 0.62 ? '#ffc300' : '#2ee66b';
  roundRect(ctx, gx, gy, gw * frac, gh, 8); ctx.fill();
  const stall = stallSpeed(state);
  const nearStall = p.speed < stall + 14;
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillStyle = state.stalling ? COLOURS.danger : nearStall ? '#ffc300' : '#9fb4d8';
  const stallText = state.stalling ? '⚠ STALL!' : `STALL ${Math.round(stall)} kt${nearStall ? ' — CLOSE!' : ''}`;
  if (!state.stalling || Math.sin(state.time * 10) > -0.3) ctx.fillText(stallText, gx, gy + gh + 30);

  }
  // Top-left status: passengers, cargo, score, aircraft. v3 panels are
  // shorter than v2's so the scene, not the chrome, owns the cover.
  panel(ctx, 24, 128, 330, 96, 14);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(`✈ ${ac.name}  (${state.aircraftIdx + 1}/9)`, 44, 158);
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(`Passengers ${state.passengers}/${ac.seats}   Cargo ${state.cargo}`, 44, 186);
  ctx.fillText(`Rescued ${state.rescued}   Score ${finalScore(state)}`, 44, 212);
  // Seat pips: gold = a rescued person aboard, each one real kilograms.
  for (let i = 0; i < ac.seats; i++) {
    ctx.fillStyle = i < state.passengers ? COLOURS.gold : 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.arc(340 - (ac.seats - 1 - i) * 13, 152, 5.5, 0, Math.PI * 2); ctx.fill();
  }

  // Top-right: objective + tide clock.
  panel(ctx, VIEW.w - 386, 128, 362, 96, 14);
  ctx.fillStyle = '#ffe08a'; ctx.font = '800 20px system-ui, sans-serif';
  const objective = state.ring
    ? `Ring: ${state.ring.island.name} · ${Math.round(ringDistance(state))} m`
    : 'All rescued — LAND on the runway!';
  ctx.fillText(objective, VIEW.w - 366, 158);
  ctx.fillStyle = '#ffffff'; ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(`Runway left: ${Math.round(usableRunwayLength(state))} m (tide ${Math.round(tideFraction(state) * 100)}%)`, VIEW.w - 366, 184);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, VIEW.w - 366, 196, 322, 16, 6); ctx.fill();
  ctx.fillStyle = '#1a8fc1';
  roundRect(ctx, VIEW.w - 366, 196, 322 * tideFraction(state), 16, 6); ctx.fill();

  // OVERLOAD banner: the decision every rescue builds toward, named with
  // its three ways out. Only when the wing is truly near the stall.
  if (isOverloaded(state) && state.mode === 'fly') {
    const bw = 660, bx = VIEW.w / 2 - bw / 2, by = 238;
    ctx.fillStyle = 'rgba(120,10,32,0.88)';
    roundRect(ctx, bx, by, bw, 62, 14); ctx.fill();
    ctx.strokeStyle = COLOURS.danger; ctx.lineWidth = 2.5;
    roundRect(ctx, bx, by, bw, 62, 14); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
    ctx.font = '900 27px system-ui, sans-serif';
    ctx.fillText(`⚠ OVERLOAD — STALL ${Math.round(stallSpeed(state))} kt · SPD ${Math.round(p.speed)} kt`, VIEW.w / 2, by + 29);
    ctx.font = '800 18px system-ui, sans-serif'; ctx.fillStyle = '#ffd7de';
    ctx.fillText('X drop cargo −250 · F burn reserve · G flaps', VIEW.w / 2, by + 53);
  }

  if (state.message && state.time < state.messageUntil) {
    panel(ctx, VIEW.w / 2 - 430, opts.cockpit ? VIEW.h - 272 : VIEW.h - 176, 860, 44, 12);
    label(ctx, state.message, VIEW.w / 2, opts.cockpit ? VIEW.h - 243 : VIEW.h - 147, 21, '#ffffff');
  }
  // v3: no compass tape. HDG already sits in the bottom bar; the tape was
  // a third heading readout crowding the cover's sky (antislop removal).
}

function instrument(ctx, name, value, cx, cy, colour = '#ffffff') {
  ctx.textAlign = 'center';
  ctx.font = '800 17px system-ui, sans-serif'; ctx.fillStyle = '#9fb4d8';
  ctx.fillText(name, cx, cy - 26);
  ctx.font = '900 40px system-ui, sans-serif'; ctx.fillStyle = colour;
  ctx.fillText(value, cx, cy + 16);
}

export function drawMap(ctx, state) {
  // v3 chart: sea gradient instead of flat near-black, a dashed gold route
  // plane -> ring -> runway, and fewer, non-colliding island names. v2's
  // chart read as green billiard balls with overlapping labels.
  const seaGrad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  seaGrad.addColorStop(0, '#0d3a5f'); seaGrad.addColorStop(1, '#082a47');
  ctx.fillStyle = seaGrad; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawTitle(ctx, false);
  label(ctx, 'CHART — 24 islands · 18 storm gates · gold ring = next rescue · white strip = sinking runway', VIEW.w / 2, 118, 20, '#cdd8ff');
  const mapX = (x) => VIEW.w / 2 + x * 0.155;
  const mapY = (z) => 452 + z * 0.122;
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(mapX(i * 550), 140); ctx.lineTo(mapX(i * 550), 770); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(90, mapY(i * 550)); ctx.lineTo(VIEW.w - 90, mapY(i * 550)); ctx.stroke();
  }
  for (const gate of state.world.gates) {
    // Storm gates as small hollow rings: weather to thread, not dark discs
    // competing with the islands.
    ctx.strokeStyle = gate.threaded ? 'rgba(46,230,107,0.85)' : 'rgba(160,180,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mapX(gate.x), mapY(gate.z), Math.max(7, gate.radius * 0.085), 0, Math.PI * 2); ctx.stroke();
  }
  for (const isl of state.world.islands) {
    const x = mapX(isl.x), y = mapY(isl.z), r = Math.max(9, isl.radius * 0.13);
    // Irregular coastline: radius wobbles by a per-island phase so no two
    // islands are the same circle.
    const phase = (isl.name.length * 1.7 + isl.radius) % 6.28;
    const blob = (rr) => {
      ctx.beginPath();
      for (let k = 0; k <= 14; k++) {
        const ang = (k / 14) * Math.PI * 2;
        const wob = 1 + 0.16 * Math.sin(ang * 3 + phase) + 0.08 * Math.sin(ang * 5 - phase);
        const px = x + Math.cos(ang) * rr * wob, py = y + Math.sin(ang) * rr * 0.86 * wob;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    ctx.fillStyle = COLOURS.sand; blob(r); ctx.fill();
    ctx.fillStyle = COLOURS.grass; blob(r * 0.72); ctx.fill();
    if (isl.waiting > 0) {
      ctx.fillStyle = COLOURS.danger;
      ctx.beginPath(); ctx.arc(x + r * 0.7, y - r * 0.7, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = '900 14px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(String(isl.waiting), x + r * 0.7, y - r * 0.7 + 5);
    }
    if (r > 40) label(ctx, isl.name, x, y + r + 16, 14, '#dbe7ff');
  }
  const rw = state.world.runway;
  ctx.save();
  ctx.translate(mapX(rw.x), mapY(rw.z));
  ctx.fillStyle = '#3a3f4a'; ctx.fillRect(-7, -42, 14, 84);
  ctx.fillStyle = '#1273a8';
  const drowned = 84 * tideFraction(state) * 0.82;
  ctx.fillRect(-7, -42, 14, drowned);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(-7, -42, 14, 84);
  ctx.restore();
  label(ctx, `RUNWAY ${Math.round(usableRunwayLength(state))} m`, mapX(rw.x), mapY(rw.z) - 56, 16, '#ffe08a');
  if (state.ring) {
    ctx.strokeStyle = COLOURS.gold; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(mapX(state.ring.x), mapY(state.ring.z), 34 + Math.sin(state.time * 3) * 4, 0, Math.PI * 2); ctx.stroke();
  }
  // Dashed gold route: where you are, who is next, where you must land.
  ctx.strokeStyle = 'rgba(255,195,0,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(mapX(state.plane.x), mapY(state.plane.z));
  if (state.ring) ctx.lineTo(mapX(state.ring.x), mapY(state.ring.z));
  ctx.lineTo(mapX(rw.x), mapY(rw.z));
  ctx.stroke(); ctx.setLineDash([]);
  // The aircraft, as a heading arrow inside a white locator ring.
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(mapX(state.plane.x), mapY(state.plane.z), 26, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.translate(mapX(state.plane.x), mapY(state.plane.z));
  ctx.rotate(state.plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(13, 14); ctx.lineTo(0, 7); ctx.lineTo(-13, 14); ctx.closePath(); ctx.fill();
  ctx.restore();
  const waiting = state.world.islands.reduce((s, i) => s + i.waiting, 0);
  panel(ctx, 24, VIEW.h - 92, 560, 68, 12);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff'; ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(`Rescued ${state.rescued} · still waiting ${waiting} · gates threaded ${state.gatesThreaded}/18`, 44, VIEW.h - 50);
  label(ctx, 'M — back to flying', VIEW.w - 150, VIEW.h - 50, 19, '#9fb4d8');
}

export function drawCockpitFrame(ctx, state) {
  // Windshield pillars and a lit instrument panel for the cockpit view (C).
  // v3: slimmer pillars and a lower dash — v2's cockpit was mostly black
  // frame with a keyhole of sunset in the middle.
  ctx.fillStyle = '#14182e';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(205, 0); ctx.lineTo(80, VIEW.h); ctx.lineTo(0, VIEW.h);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(VIEW.w, 0); ctx.lineTo(VIEW.w - 205, 0); ctx.lineTo(VIEW.w - 80, VIEW.h); ctx.lineTo(VIEW.w, VIEW.h);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, VIEW.w, 46);
  const dashY = VIEW.h - 182;
  const dash = ctx.createLinearGradient(0, dashY, 0, VIEW.h);
  dash.addColorStop(0, '#232a45'); dash.addColorStop(1, '#10131f');
  ctx.fillStyle = dash;
  ctx.beginPath();
  ctx.moveTo(90, VIEW.h); ctx.lineTo(190, dashY); ctx.lineTo(VIEW.w - 190, dashY); ctx.lineTo(VIEW.w - 90, VIEW.h);
  ctx.closePath(); ctx.fill();
  gauge(ctx, 360, dashY + 84, 56, 'SPD', Math.round(state.plane.speed), state.plane.speed / 200, '#4cc9f0');
  gauge(ctx, 540, dashY + 84, 56, 'ALT', Math.round(state.plane.alt), state.plane.alt / 900, '#2ee66b');
  gauge(ctx, 720, dashY + 84, 56, 'WEIGHT', Math.round(totalWeightKg(state)), weightFraction(state), COLOURS.danger);
  gauge(ctx, 900, dashY + 84, 56, 'FUEL', Math.round(state.fuel), state.fuel / 100, '#ffc300');
  // Yoke that tilts with the roll input.
  ctx.save();
  ctx.translate(VIEW.w / 2, VIEW.h + 6); ctx.rotate(state.plane.roll * 0.7);
  ctx.strokeStyle = '#0b0e1a'; ctx.lineWidth = 18;
  ctx.beginPath(); ctx.arc(0, 30, 82, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.restore();
  if (state.stalling) label(ctx, '⚠ STALL — nose down, full throttle!', VIEW.w / 2, dashY - 26, 30, COLOURS.danger);
}

function gauge(ctx, cx, cy, r, name, value, frac, colour) {
  ctx.fillStyle = '#0b0e1a';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = colour; ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 12, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * Math.max(0, Math.min(1, frac)));
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(String(value), cx, cy + 8);
  ctx.fillStyle = '#9fb4d8'; ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(name, cx, cy + 32);
}

export function drawEndScreen(ctx, state) {
  const won = state.mode === 'win';
  ctx.fillStyle = won ? 'rgba(8,40,26,0.38)' : 'rgba(40,8,18,0.45)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // v3: panel lifted and shrunk so the landed aircraft shows below it
  // instead of hiding behind the score card.
  panel(ctx, VIEW.w / 2 - 400, 84, 800, 472, 24);
  ctx.textAlign = 'center';
  ctx.font = '900 42px system-ui, sans-serif';
  ctx.fillStyle = won ? '#2ee66b' : COLOURS.danger;
  ctx.fillText(won ? 'YOU LANDED IT — HEAVY AND ALL' : 'THE SEA WINS THIS ONE', VIEW.w / 2, 168);
  ctx.font = '700 24px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  const lines = won
    ? [`Touchdown: ${state.landingQuality}, with ${Math.round(usableRunwayLength(state))} m of runway still dry.`,
       `Passengers delivered: ${state.passengers}  ·  rescued in total: ${state.rescued}`]
    : [state.lossReason, `Passengers aboard: ${state.passengers}  ·  rescued in total: ${state.rescued}`];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, 214 + i * 36));
  ctx.font = '800 26px system-ui, sans-serif'; ctx.fillStyle = '#ffe08a';
  const rows = [
    [`Passengers rescued × ${SCORE.passenger}`, state.rescued * SCORE.passenger],
    [`Storm eyes threaded × ${SCORE.gateThreaded}`, state.gatesThreaded * SCORE.gateThreaded],
    [`Cargo kept × ${SCORE.cargoKept}`, won ? state.cargo * SCORE.cargoKept : 0],
    [`Cargo dropped × ${SCORE.cargoDropped}`, state.droppedCargo * SCORE.cargoDropped],
    ['Butter-smooth landing bonus', won && state.landingQuality === 'butter-smooth' ? SCORE.smoothLanding : 0],
  ];
  rows.forEach(([name, pts], i) => {
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff';
    ctx.fillText(name, VIEW.w / 2 - 320, 316 + i * 38);
    ctx.textAlign = 'right'; ctx.fillStyle = pts < 0 ? COLOURS.danger : '#2ee66b';
    ctx.fillText(String(pts), VIEW.w / 2 + 320, 316 + i * 38);
  });
  ctx.textAlign = 'center';
  ctx.font = '900 40px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText(`SCORE ${finalScore(state)}`, VIEW.w / 2, 512);
  ctx.font = '700 21px system-ui, sans-serif'; ctx.fillStyle = '#9fb4d8';
  ctx.fillText('R — fly again   ·   1-9 — pick an unlocked aircraft', VIEW.w / 2, 542);
}

export function drawMenu(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,28,0.45)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawTitle(ctx, true);
  panel(ctx, VIEW.w / 2 - 470, 190, 940, 470, 22);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
  ctx.font = '700 25px system-ui, sans-serif';
  const brief = [
    'People are stranded on 24 islands. Fly through the gold ring',
    'over an island and press SPACE to winch one aboard.',
    'Every rescue makes you HEAVIER: stall speed rises, climb fades,',
    'turns widen. Drop cargo (X), burn reserve (F) or drop flaps (G).',
    'Thread 18 storm gates, then land on the one runway —',
    'before the tide drowns it.',
  ];
  brief.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, 252 + i * 38));
  ctx.font = '800 22px system-ui, sans-serif'; ctx.fillStyle = '#ffe08a';
  ctx.fillText('Arrows / WASD / mouse — fly · Shift/Ctrl — throttle · M — map · C — cockpit · P — pause', VIEW.w / 2, 512);
  ctx.font = '800 20px system-ui, sans-serif'; ctx.fillStyle = '#cdd8ff';
  AIRCRAFT.forEach((ac, i) => {
    const unlocked = state.totalRescues >= ac.unlockRescues;
    ctx.fillStyle = i === state.aircraftIdx ? '#2ee66b' : unlocked ? '#ffffff' : '#5f7196';
    ctx.fillText(`${i + 1} ${ac.name}${unlocked ? '' : ` (${ac.unlockRescues} rescues)`}`,
      VIEW.w / 2 - 360 + (i % 3) * 360, 560 + Math.floor(i / 3) * 34);
  });
  ctx.font = '900 34px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('Press ENTER to take off', VIEW.w / 2, 716);
}

export function panel(ctx, x, y, w, h, r) {
  ctx.fillStyle = COLOURS.panel;
  roundRect(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, r); ctx.stroke();
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
