// Pseudo-3D chase rendering on a 2D canvas: a camera sits behind and above
// the aircraft, world points are projected through a simple pinhole, and the
// sea, 24 islands, 18 storm gates, the gold rescue ring and the drowning
// runway are painted far-to-near. Sunset palette, no image assets.
import { COLOURS } from './config.js';
import { tideFraction, usableRunwayLength } from './flight-physics.js';

export const VIEW = { w: 1280, h: 800, focal: 720 };

export function makeProjector(state) {
  const p = state.plane;
  const camX = p.x - Math.sin(p.heading) * 70;
  const camZ = p.z + Math.cos(p.heading) * 70;
  const camAlt = p.alt + 26;
  const sinH = Math.sin(p.heading), cosH = Math.cos(p.heading);
  const horizonY = VIEW.h * 0.42 + p.pitch * 260 + Math.sin(state.time * 0.7) * 2;
  return function project(x, z, alt) {
    const dx = x - camX, dz = z - camZ;
    const forward = dx * sinH - dz * cosH;
    const right = dx * cosH + dz * sinH;
    if (forward < 18) return null;
    const scale = VIEW.focal / forward;
    return {
      x: VIEW.w / 2 + right * scale,
      y: horizonY - (alt - camAlt) * scale,
      scale, forward,
    };
  };
}

export function drawSkyAndSea(ctx, state) {
  const p = state.plane;
  const horizonY = VIEW.h * 0.42 + p.pitch * 260;
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
  sky.addColorStop(0, COLOURS.skyTop); sky.addColorStop(0.55, COLOURS.skyMid); sky.addColorStop(1, COLOURS.skyLow);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW.w, horizonY + 2);
  // Sun low over the water, ahead-left, so the runway side stays readable.
  const sunX = VIEW.w * 0.30 - Math.sin(p.heading) * 120;
  const glow = ctx.createRadialGradient(sunX, horizonY - 30, 8, sunX, horizonY - 30, 230);
  glow.addColorStop(0, 'rgba(255,210,63,0.95)'); glow.addColorStop(0.25, 'rgba(255,140,66,0.55)'); glow.addColorStop(1, 'rgba(255,140,66,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 240, horizonY - 270, 480, 300);
  ctx.fillStyle = COLOURS.sun;
  ctx.beginPath(); ctx.arc(sunX, horizonY - 30, 34, 0, Math.PI * 2); ctx.fill();

  const sea = ctx.createLinearGradient(0, horizonY, 0, VIEW.h);
  sea.addColorStop(0, '#e8764d'); sea.addColorStop(0.18, COLOURS.seaLight); sea.addColorStop(1, COLOURS.seaDeep);
  ctx.fillStyle = sea; ctx.fillRect(0, horizonY, VIEW.w, VIEW.h - horizonY);
  drawSeaGrid(ctx, state, horizonY);
}

function drawSeaGrid(ctx, state, horizonY) {
  const project = makeProjector(state);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.5;
  const step = 220, range = 2400;
  const baseX = Math.round(state.plane.x / step) * step;
  const baseZ = Math.round(state.plane.z / step) * step;
  for (let i = -8; i <= 8; i++) {
    for (const vertical of [true, false]) {
      ctx.beginPath();
      let started = false;
      for (let j = -10; j <= 10; j++) {
        const x = vertical ? baseX + i * step : baseX + j * step;
        const z = vertical ? baseZ + j * step : baseZ + i * step;
        const pt = project(x, z, 0);
        if (!pt || pt.y < horizonY - 4 || pt.y > VIEW.h + 60) { started = false; continue; }
        if (!started) { ctx.moveTo(pt.x, pt.y); started = true; } else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    }
  }
  // Sun glitter path on the water.
  ctx.fillStyle = 'rgba(255,210,63,0.20)';
  for (let i = 0; i < 26; i++) {
    const y = horizonY + 14 + i * i * 0.85;
    if (y > VIEW.h) break;
    const w = 26 + i * 9 + Math.sin(state.time * 2 + i) * 8;
    ctx.fillRect(VIEW.w * 0.30 - w / 2, y, w, 3);
  }
}

export function drawWorld(ctx, state) {
  const project = makeProjector(state);
  const drawables = [];
  for (const isl of state.world.islands) {
    const pt = project(isl.x, isl.z, 0);
    if (pt && pt.forward < 5200) drawables.push({ depth: pt.forward, kind: 'island', isl, pt });
  }
  for (const gate of state.world.gates) {
    const pt = project(gate.x, gate.z, 0);
    if (pt && pt.forward > 280 && pt.forward < 4200) drawables.push({ depth: pt.forward, kind: 'gate', gate, pt });
  }
  drawables.sort((a, b) => b.depth - a.depth);
  for (const d of drawables) {
    if (d.kind === 'island') drawIsland(ctx, state, project, d.isl);
    else drawStormGate(ctx, state, project, d.gate);
  }
  drawRunway(ctx, state, project);
  drawRescueRing(ctx, state, project);
}

function drawIsland(ctx, state, project, isl) {
  const base = project(isl.x, isl.z, 0);
  if (!base) return;
  const r = isl.radius * base.scale;
  if (r < 3 || base.x < -r - 80 || base.x > VIEW.w + r + 80) return;
  const peak = project(isl.x, isl.z, isl.height);
  const peakY = peak ? peak.y : base.y - r * 0.3;
  // Sand rim, then the green cone of the island.
  ctx.fillStyle = COLOURS.sand;
  ctx.beginPath(); ctx.ellipse(base.x, base.y, r, r * 0.30, 0, 0, Math.PI * 2); ctx.fill();
  const grad = ctx.createLinearGradient(base.x - r, peakY, base.x + r, base.y);
  grad.addColorStop(0, isl.hueShift > 0.5 ? '#37b06a' : COLOURS.grass);
  grad.addColorStop(1, COLOURS.grassDark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(base.x - r * 0.92, base.y);
  ctx.quadraticCurveTo(base.x - r * 0.35, peakY + (base.y - peakY) * 0.25, base.x, peakY);
  ctx.quadraticCurveTo(base.x + r * 0.35, peakY + (base.y - peakY) * 0.25, base.x + r * 0.92, base.y);
  ctx.closePath(); ctx.fill();
  // Palms: a leaning trunk and a star of fronds, scaled by distance.
  if (r > 26) {
    ctx.strokeStyle = '#5b4632'; ctx.lineWidth = Math.max(1.5, r * 0.016);
    for (const palm of isl.palms) {
      const foot = project(isl.x + palm.dx, isl.z + palm.dz, isl.height * 0.45);
      if (!foot) continue;
      const h = Math.min(92, 34 * foot.scale * 1.35);
      const topX = foot.x + palm.lean * h, topY = foot.y - h;
      ctx.beginPath(); ctx.moveTo(foot.x, foot.y);
      ctx.quadraticCurveTo(foot.x + palm.lean * h * 0.4, foot.y - h * 0.6, topX, topY); ctx.stroke();
      ctx.strokeStyle = '#1d7a44';
      for (let f = 0; f < 5; f++) {
        const ang = -Math.PI * (0.12 + f * 0.19);
        ctx.beginPath(); ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo(topX + Math.cos(ang) * h * 0.5, topY + Math.sin(ang) * h * 0.5 - h * 0.12,
          topX + Math.cos(ang) * h * 0.78, topY + Math.sin(ang) * h * 0.62 + h * 0.1);
        ctx.stroke();
      }
      ctx.strokeStyle = '#5b4632';
    }
  }
  // Waiting passengers wave from the beach: white dots with a rescue flag.
  if (isl.waiting > 0 && r > 30) {
    for (let i = 0; i < isl.waiting; i++) {
      const px = base.x + (i - (isl.waiting - 1) / 2) * r * 0.16;
      const py = base.y - r * 0.10 + Math.sin(state.time * 5 + i * 2) * 2;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(px, py, Math.max(3, r * 0.035), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = COLOURS.danger;
      ctx.fillRect(px, py - r * 0.16, r * 0.09, r * 0.06);
    }
  }
  // Island names only for big, left-of-runway islands: on the runway side
  // they collided with the STORM GATE and SINKING RUNWAY labels.
  if (r > 170 && base.x > 190 && base.x < 720 && base.y < 560) label(ctx, isl.name + (isl.waiting ? ` · ${isl.waiting} waiting` : ''), base.x, base.y + r * 0.36 + 16, 15);
}

function drawStormGate(ctx, state, project, gate) {
  const base = project(gate.x, gate.z, 0);
  const top = project(gate.x, gate.z, 345);
  if (!base || !top) return;
  const w = gate.radius * base.scale * 0.72;
  if (w < 8 || base.x < -w || base.x > VIEW.w + w) return;
  // A pillar of black cloud with a pale gold eye in the middle.
  const grad = ctx.createLinearGradient(base.x - w, 0, base.x + w, 0);
  grad.addColorStop(0, 'rgba(35,42,74,0)');
  grad.addColorStop(0.3, 'rgba(35,42,74,0.40)');
  grad.addColorStop(0.5, 'rgba(64,72,116,0.34)');
  grad.addColorStop(0.7, 'rgba(35,42,74,0.40)');
  grad.addColorStop(1, 'rgba(35,42,74,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(base.x - w, base.y);
  ctx.quadraticCurveTo(base.x - w * 0.8, top.y + 60, base.x - w * 0.42, top.y);
  ctx.quadraticCurveTo(base.x, top.y - 46 * base.scale, base.x + w * 0.42, top.y);
  ctx.quadraticCurveTo(base.x + w * 0.8, top.y + 60, base.x + w, base.y);
  ctx.closePath(); ctx.fill();
  // Cloud puffs capping the pillar so it reads as weather, not a mountain.
  // v3: smaller, lighter puffs — v2's black ellipses merged into one blob
  // that hid the ring and runway behind them.
  ctx.fillStyle = 'rgba(43,51,88,0.78)';
  for (let i = 0; i < 5; i++) {
    const px = base.x + (i - 2) * w * 0.30;
    const py = top.y + Math.abs(i - 2) * w * 0.08;
    ctx.beginPath(); ctx.ellipse(px, py, w * 0.27, w * 0.15, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(120,132,190,0.35)';
  for (let i = 0; i < 5; i++) {
    const px = base.x + (i - 2) * w * 0.30;
    const py = top.y - w * 0.05 + Math.abs(i - 2) * w * 0.08;
    ctx.beginPath(); ctx.ellipse(px, py, w * 0.20, w * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Rain streaks inside the pillar.
  ctx.strokeStyle = 'rgba(180,210,255,0.5)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) {
    const rx = base.x + Math.sin(i * 37.7 + Math.floor(state.time * 3)) * w * 0.7;
    const ry = top.y + ((i * 53 + state.time * 260) % Math.max(60, base.y - top.y));
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 22); ctx.stroke();
  }
  // The gold eye: thread it for the bonus.
  const eye = project(gate.x, gate.z, 215);
  if (eye && !gate.threaded && w < 340) {
    ctx.strokeStyle = 'rgba(255,195,0,0.95)'; ctx.lineWidth = Math.max(3, 7 * base.scale);
    ctx.shadowColor = 'rgba(255,195,0,0.75)'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.ellipse(eye.x, eye.y, w * 0.34, w * 0.48, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
  }
  if (w > 240) label(ctx, 'STORM GATE', base.x, top.y - 14, 17, '#cdd8ff', true);
}

function drawRunway(ctx, state, project) {
  const rw = state.world.runway;
  const usable = usableRunwayLength(state);
  const corner = (along, across, alt = 6) => project(
    rw.x + Math.sin(rw.heading) * along + Math.cos(rw.heading) * across,
    rw.z - Math.cos(rw.heading) * along + Math.sin(rw.heading) * across, alt);
  const a = corner(-rw.length / 2, -rw.width), b = corner(-rw.length / 2, rw.width);
  const c = corner(rw.length / 2, rw.width), d = corner(rw.length / 2, -rw.width);
  if (!a || !b || !c || !d) return;
  // The full strip, then the tide swallowing its near end.
  ctx.fillStyle = '#2e3342';
  poly(ctx, [a, b, c, d]);
  // White edge lines + amber edge lights so the strip reads as a runway
  // at thumbnail size, not a grey smudge on the island (v3).
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(d.x, d.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke();
  ctx.fillStyle = '#ffb703';
  for (let i = 0; i <= 8; i++) {
    const along = -rw.length / 2 + (rw.length * i) / 8;
    for (const across of [-rw.width - 6, rw.width + 6]) {
      const lamp = corner(along, across, 10);
      if (lamp) { ctx.beginPath(); ctx.arc(lamp.x, lamp.y, Math.max(2, 5 * lamp.scale), 0, Math.PI * 2); ctx.fill(); }
    }
  }
  const tideEdge = -rw.length / 2 + usable;
  const ta = corner(tideEdge, -rw.width - 14, 8), tb = corner(tideEdge, rw.width + 14, 8);
  const tc = corner(rw.length / 2, rw.width + 14, 8), td = corner(rw.length / 2, -rw.width - 14, 8);
  if (ta && tb && tc && td) {
    // Wait: the tide eats from the far end in this projection; paint the
    // drowned portion (beyond usable length) as water with foam.
    const da = corner(tideEdge, -rw.width, 9), db = corner(tideEdge, rw.width, 9);
    const dc = corner(rw.length / 2, rw.width, 9), dd = corner(rw.length / 2, -rw.width, 9);
    if (da && db && dc && dd) {
      ctx.fillStyle = 'rgba(18,115,168,0.92)';
      poly(ctx, [da, db, dc, dd]);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(da.x, da.y); ctx.lineTo(db.x, db.y); ctx.stroke();
    }
  }
  // Threshold stripes and centreline on the still-dry part.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) {
    const s1 = corner(-rw.length / 2 + 8, -rw.width + 8 + i * (rw.width * 2 - 16) / 4, 9);
    const s2 = corner(-rw.length / 2 + 52, -rw.width + 8 + i * (rw.width * 2 - 16) / 4 + 12, 9);
    if (s1 && s2) ctx.fillRect(Math.min(s1.x, s2.x), Math.min(s1.y, s2.y), Math.max(2, Math.abs(s2.x - s1.x)), Math.max(2, Math.abs(s2.y - s1.y)));
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([14, 12]);
  const midA = corner(-rw.length / 2 + 60, 0, 9), midB = corner(tideEdge - 10, 0, 9);
  if (midA && midB) { ctx.beginPath(); ctx.moveTo(midA.x, midA.y); ctx.lineTo(midB.x, midB.y); ctx.stroke(); }
  ctx.setLineDash([]);
  const labelPt = corner(0, 0, 150);
  if (labelPt && labelPt.forward < 3400) {
    label(ctx, `SINKING RUNWAY · ${Math.round(usable)} m left`, labelPt.x + 34, labelPt.y, 24, '#ffffff', true);
    label(ctx, `tide ${Math.round(tideFraction(state) * 100)}% — land before it drowns`, labelPt.x + 34, labelPt.y + 29, 17, '#ffe08a', true);
  }
}

function drawRescueRing(ctx, state, project) {
  if (!state.ring) return;
  const centre = project(state.ring.x, state.ring.z, state.ring.alt);
  if (!centre) return;
  const r = state.ring.radius * centre.scale;
  if (r < 6) return;
  const pulse = 1 + Math.sin(state.time * 3.2) * 0.045;
  ctx.strokeStyle = COLOURS.gold;
  ctx.lineWidth = Math.max(3, r * 0.10);
  ctx.shadowColor = 'rgba(255,195,0,0.8)'; ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.ellipse(centre.x, centre.y, r * pulse, r * 1.18 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1.5, r * 0.03);
  ctx.beginPath(); ctx.ellipse(centre.x, centre.y, r * 0.86 * pulse, r * 1.02 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  if (r > 34) label(ctx, `RESCUE RING · ${state.ring.island.waiting} waiting`, centre.x, centre.y - r * 1.32, 19, '#ffe08a', true);
}

// The storm wall closing in behind the aircraft: dark cloud banks framing the
// left of the screen with lightning, so the weather reads as pursuit.
export function drawStormWall(ctx, state) {
  // v3: a narrower, lighter wall hugging the left edge. v2's wall reached
  // a third across the cover and fought the aircraft for the same pixels.
  const grad = ctx.createLinearGradient(0, 0, 300, 0);
  grad.addColorStop(0, 'rgba(19,23,48,0.92)');
  grad.addColorStop(0.7, 'rgba(35,42,74,0.45)');
  grad.addColorStop(1, 'rgba(35,42,74,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 300, VIEW.h);
  ctx.fillStyle = 'rgba(43,51,88,0.88)';
  for (let i = 0; i < 9; i++) {
    const cx = 6 + (i % 3) * 72 + Math.sin(state.time * 0.6 + i) * 8;
    const cy = 70 + i * 88;
    ctx.beginPath(); ctx.ellipse(cx, cy, 108, 50, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (Math.sin(state.time * 2.3) > 0.93) {
    ctx.strokeStyle = '#fff7ae'; ctx.lineWidth = 3;
    ctx.beginPath();
    let lx = 150, ly = 120; ctx.moveTo(lx, ly);
    for (let i = 0; i < 5; i++) { lx += (i % 2 ? -26 : 30); ly += 52; ctx.lineTo(lx, ly); }
    ctx.stroke();
  }
  label(ctx, 'STORM WALL BEHIND YOU', 118, 598, 16, '#cdd8ff');
}

export function label(ctx, text, x, y, size = 16, colour = '#ffffff', pill = false) {
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  if (pill) {
    // Dark backing so key labels survive at contact-sheet size.
    const w = ctx.measureText(text).width + 22;
    ctx.fillStyle = 'rgba(10,14,28,0.72)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - size - 6, w, size + 15, 9);
    ctx.fill();
  }
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,14,28,0.75)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}

function poly(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath(); ctx.fill();
}
