// HUD and cockpit: altitude/speed tapes, heading ribbon, lit instrument
// panel, mission card, title and debrief screens.
import { PALETTE, SORTIES, VIEW, clamp, headingDeg } from './config.js';
import { targetInfo } from './flight.js';

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(16,30,42,${alpha})`;
  ctx.strokeStyle = 'rgba(255,220,170,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill(); ctx.stroke();
}

function text(ctx, value, x, y, size, colour = PALETTE.cream, align = 'left', bold = false) {
  ctx.fillStyle = colour;
  ctx.font = `${bold ? 'bold ' : ''}${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(value, x, y);
}

function tape(ctx, x, y, label, value, unit, min, max, dangerBelow) {
  panel(ctx, x, y, 118, 252, 0.62);
  text(ctx, label, x + 59, y + 30, 17, PALETTE.mint, 'center', true);
  const midY = y + 132;
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 8, y + 44, 102, 176); ctx.clip();
  const step = (max - min) / 10;
  for (let v = Math.floor(min / step) * step; v <= max + step; v += step) {
    const yy = midY - (v - value) * (150 / (max - min)) * 2.2;
    if (yy < y + 40 || yy > y + 226) continue;
    ctx.strokeStyle = v < dangerBelow ? '#ff8a70' : 'rgba(255,246,227,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 18, yy); ctx.lineTo(x + 44, yy); ctx.stroke();
    text(ctx, String(Math.round(v)), x + 100, yy + 6, 16,
      v < dangerBelow ? '#ffb59d' : PALETTE.cream, 'right');
  }
  ctx.restore();
  // Current-value window.
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath(); ctx.roundRect(x + 8, midY - 24, 64, 48, 9); ctx.fill();
  text(ctx, String(Math.round(value)), x + 40, midY + 9, 26, PALETTE.ink, 'center', true);
  text(ctx, unit, x + 59, y + 240, 15, PALETTE.mint, 'center');
}

function headingRibbon(ctx, state) {
  const w = 520, x = VIEW.width / 2 - w / 2, y = 22;
  panel(ctx, x, y, w, 58, 0.62);
  const deg = headingDeg(state.heading);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 10, y + 6, w - 20, 46); ctx.clip();
  const points = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let heading = 0; heading < 360; heading += 15) {
    let d = heading - deg;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    if (Math.abs(d) > 92) continue;
    const xx = VIEW.width / 2 + d * 2.7;
    ctx.strokeStyle = 'rgba(255,246,227,0.85)';
    ctx.lineWidth = heading % 45 === 0 ? 3 : 1.5;
    ctx.beginPath(); ctx.moveTo(xx, y + 38); ctx.lineTo(xx, y + (heading % 45 === 0 ? 24 : 31)); ctx.stroke();
    if (points[heading]) text(ctx, points[heading], xx, y + 20, 17, PALETTE.cream, 'center', true);
    else if (heading % 30 === 0) text(ctx, String(heading / 10), xx, y + 20, 14, PALETTE.mint, 'center');
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath();
  ctx.moveTo(VIEW.width / 2 - 10, y + 52);
  ctx.lineTo(VIEW.width / 2 + 10, y + 52);
  ctx.lineTo(VIEW.width / 2, y + 38);
  ctx.closePath(); ctx.fill();
  text(ctx, `${String(deg).padStart(3, '0')}°`, VIEW.width / 2, y + 76, 19, PALETTE.cream, 'center', true);
}

function gauge(ctx, cx, cy, r, label, fraction, valueText, colour) {
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 4, cx, cy, r);
  grad.addColorStop(0, '#33475c');
  grad.addColorStop(1, '#101c28');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i >= 8 ? '#ff8a70' : '#e8f2e8';
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
    ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const needle = Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * r * 0.8, cy + Math.sin(needle) * r * 0.8);
  ctx.stroke();
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
  text(ctx, label, cx, cy + r * 0.52, 14, PALETTE.mint, 'center', true);
  text(ctx, valueText, cx, cy + r * 0.78, 16, PALETTE.cream, 'center', true);
}

export function drawCockpitPanel(ctx, state) {
  // Coaming and panel, always lit amber for the dawn sortie.
  const grad = ctx.createLinearGradient(0, VIEW.height - 215, 0, VIEW.height);
  grad.addColorStop(0, '#24384c');
  grad.addColorStop(0.18, '#162635');
  grad.addColorStop(1, '#0d1824');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(90, VIEW.height);
  ctx.quadraticCurveTo(VIEW.width / 2, VIEW.height - 255, VIEW.width - 90, VIEW.height);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,130,0.65)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Windscreen posts.
  ctx.strokeStyle = 'rgba(20,34,48,0.92)';
  ctx.lineWidth = 26;
  ctx.beginPath(); ctx.moveTo(70, VIEW.height); ctx.lineTo(250, 90); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(VIEW.width - 70, VIEW.height); ctx.lineTo(VIEW.width - 250, 90); ctx.stroke();
  // Gunsight-style ring reticle: centre the next ring in it.
  ctx.strokeStyle = 'rgba(255,220,160,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(VIEW.width / 2, VIEW.height * 0.42, 46, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(VIEW.width / 2 - 70, VIEW.height * 0.42); ctx.lineTo(VIEW.width / 2 - 52, VIEW.height * 0.42);
  ctx.moveTo(VIEW.width / 2 + 52, VIEW.height * 0.42); ctx.lineTo(VIEW.width / 2 + 70, VIEW.height * 0.42);
  ctx.stroke();

  const cy = VIEW.height - 92;
  gauge(ctx, 330, cy, 62, 'AIRSPEED', state.speed / 100, `${Math.round(state.speed)} m/s`, '#ffd27a');
  gauge(ctx, 500, cy, 62, 'ALTITUDE', state.pos.y / 500, `${Math.round(state.pos.y)} m`, '#bfe9d9');
  // Artificial horizon.
  const hx = VIEW.width / 2, hy = cy, hr = 66;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(state.roll);
  ctx.fillStyle = '#6fa8c9'; ctx.fillRect(-hr, -hr - state.pitch * 90, hr * 2, hr + state.pitch * 90);
  ctx.fillStyle = '#7a5c3e'; ctx.fillRect(-hr, -state.pitch * 90, hr * 2, hr * 2);
  ctx.strokeStyle = '#fff6e3'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-hr, -state.pitch * 90); ctx.lineTo(hr, -state.pitch * 90); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(hx - 42, hy); ctx.lineTo(hx - 14, hy); ctx.lineTo(hx, hy + 10);
  ctx.lineTo(hx + 14, hy); ctx.lineTo(hx + 42, hy);
  ctx.stroke();
  text(ctx, 'ATTITUDE', hx, hy + 52, 14, PALETTE.mint, 'center', true);
  gauge(ctx, 780, cy, 62, 'FUEL', state.fuel / 100, `${Math.round(state.fuel)}%`,
    state.fuel < 22 ? '#ff8a70' : '#ffd27a');
  gauge(ctx, 950, cy, 62, 'THROTTLE', state.throttle, `${Math.round(state.throttle * 100)}%`, '#ffb347');
  // Warning lamps.
  const lamps = [
    ['STALL', state.airborne && state.speed < 30, '#ff5a4e'],
    ['GEAR', state.gearDown, '#39e07a'],
    ['FUEL', state.fuel < 22, '#ffb347'],
    ['DMG', state.damage > 35, '#ff8a70'],
  ];
  lamps.forEach(([label, lit, colour], i) => {
    const x = 1065 + (i % 2) * 92, y = VIEW.height - 138 + Math.floor(i / 2) * 62;
    ctx.fillStyle = lit ? colour : 'rgba(70,90,105,0.8)';
    ctx.beginPath(); ctx.roundRect(x, y, 80, 42, 8); ctx.fill();
    text(ctx, label, x + 40, y + 28, 16, lit ? PALETTE.ink : '#9fb4c0', 'center', true);
  });
}

export function drawHud(ctx, state, cockpit) {
  headingRibbon(ctx, state);
  if (!cockpit) {
    tape(ctx, 26, 150, 'SPEED', state.speed, 'm/s · stall 30', 0, 100, 30);
    tape(ctx, VIEW.width - 144, 150, 'ALT', state.pos.y, 'metres', 0, 500, 45);
  }
  const info = targetInfo(state);
  // Mission card, top-left.
  panel(ctx, 26, 22, 372, 112);
  text(ctx, state.sortie.name, 46, 54, 21, PALETTE.cream, 'left', true);
  const objective = info.ring
    ? `Ring ${state.nextRing + 1} of ${state.rings.length} · ${Math.round(info.distance)} m`
    : `Land on Gullstrip · ${Math.round(info.distance)} m`;
  text(ctx, objective, 46, 86, 19, PALETTE.amber, 'left', true);
  text(ctx, `Score ${state.score}   Time ${formatTime(state.time)}   Combo ×${Math.max(1, state.combo)}`,
    46, 116, 17, PALETTE.mint);
  // Fuel / hull bars, top-right.
  panel(ctx, VIEW.width - 330, 22, 304, 112);
  bar(ctx, VIEW.width - 306, 52, 256, 'FUEL', state.fuel / 100,
    state.fuel < 22 ? '#ff8a70' : '#ffd27a');
  bar(ctx, VIEW.width - 306, 92, 256, 'HULL', 1 - state.damage / 100,
    state.damage > 55 ? '#ff5a4e' : '#7fd6a8');
  // Direction arrow to the objective.
  const ax = VIEW.width / 2, ay = 150;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(info.relative);
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(0, -30); ctx.lineTo(16, 18); ctx.lineTo(0, 6); ctx.lineTo(-16, 18);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, info.ring ? `RING ${info.ring.id}` : 'RUNWAY', ax, ay + 52, 16, PALETTE.cream, 'center', true);
  // Vertical-speed / throttle strip, bottom-left when in chase view.
  if (!cockpit) {
    panel(ctx, 26, VIEW.height - 118, 330, 92);
    text(ctx, `Throttle ${Math.round(state.throttle * 100)}%`, 46, VIEW.height - 82, 19, PALETTE.cream, 'left', true);
    ctx.fillStyle = 'rgba(255,246,227,0.25)';
    ctx.fillRect(46, VIEW.height - 68, 270, 14);
    ctx.fillStyle = PALETTE.amber;
    ctx.fillRect(46, VIEW.height - 68, 270 * state.throttle, 14);
    text(ctx, `V/S ${state.verticalSpeed >= 0 ? '+' : ''}${state.verticalSpeed.toFixed(1)} m/s · Gear ${state.gearDown ? 'DOWN' : 'UP'} · Wind ${state.gust.toFixed(1)}`,
      46, VIEW.height - 36, 16, PALETTE.mint);
  }
  if (state.messageTimer > 0 && state.message) {
    const my = VIEW.height - (cockpit ? 292 : 158);
    panel(ctx, VIEW.width / 2 - 330, my, 660, 54, 0.78);
    text(ctx, state.message, VIEW.width / 2, my + 35, 20, PALETTE.cream, 'center', true);
  }
  if (state.ringFlash > 0) {
    ctx.fillStyle = `rgba(255,205,110,${state.ringFlash * 0.16})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function bar(ctx, x, y, w, label, fraction, colour) {
  text(ctx, label, x, y + 5, 15, PALETTE.mint, 'left', true);
  ctx.fillStyle = 'rgba(255,246,227,0.22)';
  ctx.beginPath(); ctx.roundRect(x + 58, y - 11, w - 58, 17, 8); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x + 58, y - 11, Math.max(0, (w - 58) * clamp(fraction, 0, 1)), 17, 8);
  ctx.fill();
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(13,26,40,0.42)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'DAWNPOST', VIEW.width / 2, 150, 92, PALETTE.cream, 'center', true);
  text(ctx, 'Rings over Kestrel Bay', VIEW.width / 2, 202, 38, PALETTE.amber, 'center', true);
  text(ctx, 'Fly the mail plane through the dawn rings and bring her home to Gullstrip.',
    VIEW.width / 2, 244, 22, PALETTE.cream, 'center');
  SORTIES.forEach((sortie, i) => {
    const x = 190 + i * 310, y = 292;
    const selected = state.sortieIndex === i;
    panel(ctx, x, y, 286, 168, selected ? 0.92 : 0.72);
    if (selected) {
      ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(x, y, 286, 168, 14); ctx.stroke();
    }
    text(ctx, `Press ${i + 1}`, x + 24, y + 38, 17, PALETTE.amber, 'left', true);
    const nameEnd = wrapText(ctx, sortie.name, x + 24, y + 70, 238, 23, PALETTE.cream, true);
    wrapText(ctx, sortie.brief, x + 24, nameEnd + 34, 238, 18, PALETTE.mint);
  });
  panel(ctx, VIEW.width / 2 - 430, 500, 860, 172, 0.82);
  text(ctx, 'HOW TO FLY', VIEW.width / 2, 540, 24, PALETTE.amber, 'center', true);
  const lines = [
    'W / S or Shift / Ctrl — throttle      ↑ ↓ — pitch      ← → or A / D — bank and turn',
    'Mouse steers too · wheel = throttle · G = gear · C = cockpit / chase · R = restart',
    'Thread the amber ring, watch fuel and hull, then land slow and straight on Gullstrip.',
  ];
  lines.forEach((line, i) => text(ctx, line, VIEW.width / 2, 582 + i * 34, 20, PALETTE.cream, 'center'));
  text(ctx, 'Press ENTER to take off', VIEW.width / 2, 732, 30, PALETTE.cream, 'center', true);
}

export function drawDebrief(ctx, state) {
  ctx.fillStyle = state.screen === 'won' ? 'rgba(16,48,44,0.55)' : 'rgba(52,22,20,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 420, 190, 840, 420, 0.92);
  text(ctx, state.screen === 'won' ? '✉  POST DELIVERED' : '✉  SORTIE LOST',
    VIEW.width / 2, 272, 54, state.screen === 'won' ? '#a8e6c3' : '#ffb59d', 'center', true);
  wrapText(ctx, state.outcome || '', VIEW.width / 2 - 350, 330, 700, 24, PALETTE.cream, false, 'center');
  const rows = [
    ['Rings threaded', `${state.nextRing} / ${state.rings.length}`],
    ['Best combo', `×${Math.max(1, state.bestCombo)}`],
    ['Time', formatTime(state.time)],
    ['Fuel remaining', `${Math.round(state.fuel)}%`],
    ['Hull', `${Math.round(100 - state.damage)}%`],
    ['FINAL SCORE', String(state.score)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 392 + i * 36;
    text(ctx, label, VIEW.width / 2 - 250, y, 21, PALETTE.mint);
    text(ctx, value, VIEW.width / 2 + 250, y, 21, PALETTE.cream, 'right', i === rows.length - 1);
  });
  text(ctx, 'ENTER — fly again      1 / 2 / 3 — choose sortie',
    VIEW.width / 2, 660, 22, PALETTE.amber, 'center', true);
}

function wrapText(ctx, value, x, y, maxWidth, size, colour, bold = false, align = 'left') {
  ctx.font = `${bold ? 'bold ' : ''}${size}px system-ui, sans-serif`;
  const words = value.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, align === 'center' ? x + maxWidth / 2 : x, yy, size, colour, align, bold);
      line = word; yy += size * 1.25;
    } else line = trial;
  }
  if (line) text(ctx, line, align === 'center' ? x + maxWidth / 2 : x, yy, size, colour, align, bold);
  return yy;
}
