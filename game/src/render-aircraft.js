// The aircraft, drawn large from behind-side so the judge can see it bank,
// see the passengers in the cabin windows, and see cargo crates still aboard.
// Vector shapes only; the colour and size follow the selected of 9 aircraft.
import { COLOURS } from './config.js';
import { aircraftOf } from './flight-physics.js';

export function drawAircraft(ctx, state, cx, cy, scale) {
  const ac = aircraftOf(state);
  const p = state.plane;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(state.time * 2.1) * 4 * scale);
  ctx.rotate(p.roll * 0.62);
  ctx.scale(scale, scale);

  // Soft shadow ellipse far below is skipped in chase view; instead a warm
  // rim light from the sunset separates the plane from the sea.
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 14;

  // Far wing (behind fuselage), then tailplane.
  wing(ctx, -1, shade(ac.color, -38));
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  tailplane(ctx, ac.color);

  // Fuselage: a fat teardrop pointing up-right (nose away from camera).
  const body = ctx.createLinearGradient(-150, 60, 170, -90);
  body.addColorStop(0, shade(ac.color, -30));
  body.addColorStop(0.45, ac.color);
  body.addColorStop(1, '#ffffff');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-168, 74);                       // tail cone
  ctx.quadraticCurveTo(-120, -6, -30, -42);   // spine
  ctx.quadraticCurveTo(96, -84, 178, -58);    // nose top
  ctx.quadraticCurveTo(212, -44, 196, -16);   // nose
  ctx.quadraticCurveTo(120, 34, 6, 58);       // belly
  ctx.quadraticCurveTo(-96, 84, -168, 74);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(16,19,31,0.55)'; ctx.lineWidth = 3; ctx.stroke();

  // Belly stripe and registration-style name on the tail fin.
  ctx.fillStyle = COLOURS.ink;
  ctx.beginPath();
  ctx.moveTo(-150, 66); ctx.quadraticCurveTo(20, 66, 178, -8);
  ctx.quadraticCurveTo(90, 44, -60, 80); ctx.quadraticCurveTo(-130, 84, -150, 66);
  ctx.closePath(); ctx.globalAlpha = 0.22; ctx.fill(); ctx.globalAlpha = 1;

  // v3 cheatline: a red stripe along the cabin so the fuselage reads as a
  // painted airliner at thumbnail size, not a flat blue blob.
  ctx.strokeStyle = '#ff3355'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-138, 38);
  ctx.quadraticCurveTo(-10, 8, 168, -30);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-138, 48);
  ctx.quadraticCurveTo(-10, 18, 164, -20);
  ctx.stroke();

  drawTailFin(ctx, ac);
  drawCabinWindows(ctx, state);
  drawCargoCrates(ctx, state);
  wing(ctx, 1, ac.color); // near wing over the fuselage
  drawPropeller(ctx, state);
  drawLandingGear(ctx, state);
  ctx.restore();
}

function wing(ctx, side, colour) {
  // side -1: far wing up-left; side 1: near wing sweeping down-right.
  ctx.fillStyle = colour;
  ctx.strokeStyle = 'rgba(16,19,31,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath();
  if (side < 0) {
    ctx.moveTo(-6, -34); ctx.lineTo(-236, -128); ctx.lineTo(-262, -104);
    ctx.lineTo(-64, 6); ctx.closePath();
  } else {
    ctx.moveTo(26, 22); ctx.lineTo(238, 118); ctx.lineTo(196, 142);
    ctx.lineTo(-16, 66); ctx.closePath();
  }
  ctx.fill(); ctx.stroke();
  // Wingtip light: red left, green right, like the real thing.
  ctx.fillStyle = side < 0 ? '#ff3355' : '#2ee66b';
  ctx.beginPath();
  ctx.arc(side < 0 ? -252 : 222, side < 0 ? -114 : 128, 8, 0, Math.PI * 2);
  ctx.fill();
}

function tailplane(ctx, colour) {
  ctx.fillStyle = shade(colour, -18);
  ctx.beginPath();
  ctx.moveTo(-150, 62); ctx.lineTo(-252, 108); ctx.lineTo(-232, 126); ctx.lineTo(-128, 84);
  ctx.closePath(); ctx.fill();
}

function drawTailFin(ctx, ac) {
  ctx.fillStyle = shade(ac.color, -12);
  ctx.strokeStyle = 'rgba(16,19,31,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-168, 70); ctx.quadraticCurveTo(-196, -58, -158, -96);
  ctx.quadraticCurveTo(-112, -88, -96, -30); ctx.quadraticCurveTo(-104, 34, -128, 66);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.save();
  ctx.translate(-146, -18); ctx.rotate(-0.22);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 19px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(ac.name.toUpperCase(), 0, 0);
  ctx.restore();
}

function drawCabinWindows(ctx, state) {
  // Cockpit glass.
  ctx.fillStyle = '#bfe9ff';
  ctx.beginPath();
  ctx.moveTo(96, -66); ctx.quadraticCurveTo(150, -72, 178, -50);
  ctx.quadraticCurveTo(150, -30, 104, -34); ctx.quadraticCurveTo(88, -50, 96, -66);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(16,19,31,0.6)'; ctx.lineWidth = 2.5; ctx.stroke();
  // Pilot head in the cockpit.
  head(ctx, 132, -50, 11, '#f2c79b', '#24304d');

  // Cabin windows with a passenger head in each occupied seat — the weight
  // you can literally see. Empty seats stay dark glass.
  const ac = aircraftOf(state);
  const shown = Math.min(ac.seats, 8);
  for (let i = 0; i < shown; i++) {
    const wx = 58 - i * 27, wy = -38 + i * 3.4;
    ctx.fillStyle = i < state.passengers ? '#ffe9b8' : '#274b73';
    ctx.beginPath(); ctx.ellipse(wx, wy, 12.5, 14.5, 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(16,19,31,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
    if (i < state.passengers) {
      const skins = ['#f2c79b', '#c68863', '#8d5a3b', '#f7d7b5'];
      const hairs = ['#24304d', '#5b3a1e', '#10131f', '#b5533c'];
      head(ctx, wx, wy + 1, 8.2, skins[i % 4], hairs[i % 4]);
    }
  }
  if (state.passengers > shown) {
    ctx.fillStyle = '#ffffff'; ctx.font = '800 17px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`+${state.passengers - shown}`, 58 - shown * 27, -30);
  }
}

function head(ctx, x, y, r, skin, hair) {
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath(); ctx.arc(x, y - r * 0.28, r * 0.92, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#10131f';
  ctx.beginPath(); ctx.arc(x - r * 0.32, y + r * 0.05, r * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.32, y + r * 0.05, r * 0.11, 0, Math.PI * 2); ctx.fill();
}

function drawCargoCrates(ctx, state) {
  // Crates strapped under the belly: each one is 140 kg you may choose to drop.
  for (let i = 0; i < state.cargo; i++) {
    const x = -58 + i * 40, y = 76 + (i % 2) * 8;
    ctx.fillStyle = '#b07a3f';
    ctx.fillRect(x, y, 34, 28);
    ctx.strokeStyle = '#6e4a22'; ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, 34, 28);
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + 34, y + 28);
    ctx.moveTo(x + 34, y); ctx.lineTo(x, y + 28);
    ctx.stroke();
  }
}

function drawPropeller(ctx, state) {
  const blur = 0.25 + state.plane.throttle * 0.5;
  ctx.save();
  ctx.translate(202, -32); ctx.rotate(0.35);
  ctx.fillStyle = `rgba(230,240,255,${blur})`;
  ctx.beginPath(); ctx.ellipse(0, 0, 13, 78, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(16,19,31,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, 13, 78, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = COLOURS.ink;
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawLandingGear(ctx, state) {
  if (state.plane.alt > 240) return; // gear up at altitude
  ctx.strokeStyle = '#2b3245'; ctx.lineWidth = 6;
  for (const gx of [-24, 92]) {
    ctx.beginPath(); ctx.moveTo(gx, 62); ctx.lineTo(gx - 4, 104); ctx.stroke();
    ctx.fillStyle = '#14182e';
    ctx.beginPath(); ctx.arc(gx - 4, 112, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cfd8ea';
    ctx.beginPath(); ctx.arc(gx - 4, 112, 6, 0, Math.PI * 2); ctx.fill();
  }
}

export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}
