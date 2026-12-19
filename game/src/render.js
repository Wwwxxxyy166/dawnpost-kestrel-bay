// Chase-view renderer: projected terrain mesh, sea, rings, runway,
// harbour town, lighthouse and the Dawnpost aircraft herself.
import { PALETTE, VIEW, clamp, lerp } from './config.js';
import { LIGHTHOUSE, RUNWAY, terrainHeight, townHouses, treesNear } from './world.js';

const HOUSES = townHouses();

export function makeCamera(state) {
  const back = 46, up = 15;
  const cx = state.pos.x - Math.sin(state.heading) * back;
  const cz = state.pos.z - Math.cos(state.heading) * back;
  const cy = Math.max(state.pos.y + up, terrainHeight(cx, cz) + 9);
  return {
    x: cx, y: cy, z: cz,
    heading: state.heading, pitch: state.pitch * 0.55 - 0.04,
    roll: state.roll * 0.45,
  };
}

function projector(cam) {
  const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
  const sinP = Math.sin(cam.pitch), cosP = Math.cos(cam.pitch);
  const focal = (VIEW.width / 2) / Math.tan(VIEW.fov / 2);
  return (x, y, z) => {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const forward = dx * sinH + dz * cosH;
    const right = dx * cosH - dz * sinH;
    const upCam = dy * cosP - forward * sinP;
    const depth = forward * cosP + dy * sinP;
    if (depth < 4) return null;
    let sx = VIEW.width / 2 + (right / depth) * focal;
    let sy = VIEW.height / 2 - (upCam / depth) * focal;
    // Camera roll: rotate the whole frame a little with the bank.
    const rx = sx - VIEW.width / 2, ry = sy - VIEW.height / 2;
    const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
    sx = VIEW.width / 2 + rx * cr - ry * sr;
    sy = VIEW.height / 2 + rx * sr + ry * cr;
    return { x: sx, y: sy, depth, scale: focal / depth };
  };
}

function poly(ctx, points, fill) {
  if (points.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function terrainColour(h, slope, depth) {
  const fog = clamp(depth / 5200, 0, 0.72);
  let base;
  if (h < 2) base = [232, 210, 154];
  else if (h < 42) base = [95, 158, 87];
  else if (h < 92) base = [157, 187, 99];
  else if (h < 138) base = [122, 114, 104];
  else base = [244, 247, 245];
  const shade = clamp(1 - slope * 0.012, 0.72, 1.08);
  const fogRgb = [246, 201, 139];
  const rgb = base.map((v, i) => Math.round(lerp(v * shade, fogRgb[i], fog)));
  return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
}

function drawSky(ctx, cam, time) {
  const horizonY = VIEW.height / 2 + Math.sin(cam.pitch) * 420;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.42, PALETTE.skyMid);
  grad.addColorStop(0.62, PALETTE.horizon);
  grad.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Low dawn sun, fixed in the east: it swings as you turn.
  const sunRel = ((Math.PI / 2 - cam.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  if (Math.abs(sunRel) < 1.2) {
    const sx = VIEW.width / 2 + Math.tan(sunRel) * 900;
    const sy = horizonY - 130;
    const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 260);
    glow.addColorStop(0, 'rgba(255,233,184,0.95)');
    glow.addColorStop(0.25, 'rgba(255,201,120,0.45)');
    glow.addColorStop(1, 'rgba(255,201,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 280, sy - 280, 560, 560);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fill();
  }
  // Drifting dawn clouds, two parallax bands.
  ctx.fillStyle = 'rgba(255,238,218,0.42)';
  for (let i = 0; i < 14; i++) {
    const seed = i * 173.3;
    const rel = ((seed - cam.heading * 260) % 1800 + 1800) % 1800 - 900;
    const cx = VIEW.width / 2 + rel * 1.5;
    const cy = 60 + (i % 5) * 44 + Math.sin(time * 0.05 + i) * 4;
    const w = 90 + (i % 4) * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w, w * 0.16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + w * 0.4, cy + 8, w * 0.6, w * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSea(ctx, project, cam, time) {
  const size = 9000;
  const corners = [
    project(cam.x - size, 0, cam.z - size), project(cam.x + size, 0, cam.z - size),
    project(cam.x + size, 0, cam.z + size), project(cam.x - size, 0, cam.z + size),
  ];
  // Sea as a horizon band: fill everything below the projected far edge.
  const grad = ctx.createLinearGradient(0, VIEW.height * 0.45, 0, VIEW.height);
  grad.addColorStop(0, PALETTE.seaLight);
  grad.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, VIEW.height * 0.46, VIEW.width, VIEW.height * 0.54);
  // Sun glitter lanes.
  ctx.strokeStyle = 'rgba(255,225,170,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const z = cam.z + 220 + i * 130;
    const wobble = Math.sin(time * 1.4 + i * 2.1) * 60;
    const a = project(cam.x + 500 + wobble, 0.4, z);
    const b = project(cam.x + 760 + wobble, 0.4, z);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
  void corners;
}

function drawTerrain(ctx, project, cam) {
  const step = 150, range = 3300;
  const gx = Math.round(cam.x / step), gz = Math.round(cam.z / step);
  const cells = [];
  const span = Math.ceil(range / step);
  for (let i = -span; i < span; i++) {
    for (let j = -span; j < span; j++) {
      const x = (gx + i) * step, z = (gz + j) * step;
      const dx = x - cam.x, dz = z - cam.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range) continue;
      const forward = dx * Math.sin(cam.heading) + dz * Math.cos(cam.heading);
      if (forward < -step) continue;
      cells.push({ x, z, dist });
    }
  }
  cells.sort((a, b) => b.dist - a.dist);
  for (const cell of cells) {
    const { x, z } = cell;
    const h00 = terrainHeight(x, z), h10 = terrainHeight(x + step, z);
    const h11 = terrainHeight(x + step, z + step), h01 = terrainHeight(x, z + step);
    const avg = (h00 + h10 + h11 + h01) / 4;
    if (avg < -4) continue;
    const pts = [
      project(x, Math.max(h00, -2), z), project(x + step, Math.max(h10, -2), z),
      project(x + step, Math.max(h11, -2), z + step), project(x, Math.max(h01, -2), z + step),
    ];
    const slope = Math.abs(h10 - h00) + Math.abs(h01 - h00);
    poly(ctx, pts, terrainColour(avg, slope, cell.dist));
  }
}

function drawRunway(ctx, project, time) {
  const hw = RUNWAY.width / 2, hl = RUNWAY.length / 2, y = RUNWAY.elev + 0.6;
  const corners = [
    project(RUNWAY.x - hw, y, RUNWAY.z - hl), project(RUNWAY.x + hw, y, RUNWAY.z - hl),
    project(RUNWAY.x + hw, y, RUNWAY.z + hl), project(RUNWAY.x - hw, y, RUNWAY.z + hl),
  ];
  poly(ctx, corners, '#3c4652');
  // Threshold bars and centreline dashes.
  ctx.fillStyle = '#f5f2e8';
  for (let i = 0; i < 6; i++) {
    const x = RUNWAY.x - hw + 6 + i * ((RUNWAY.width - 12) / 5);
    const a = project(x, y + 0.2, RUNWAY.z - hl + 8);
    const b = project(x + 3, y + 0.2, RUNWAY.z - hl + 44);
    if (a && b) ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y),
      Math.max(2, Math.abs(b.x - a.x)), Math.max(2, Math.abs(b.y - a.y)));
  }
  for (let z = -hl + 70; z < hl - 40; z += 64) {
    const a = project(RUNWAY.x - 1.6, y + 0.2, RUNWAY.z + z);
    const b = project(RUNWAY.x + 1.6, y + 0.2, RUNWAY.z + z + 34);
    poly(ctx, [a, project(RUNWAY.x + 1.6, y + 0.2, RUNWAY.z + z), b,
      project(RUNWAY.x - 1.6, y + 0.2, RUNWAY.z + z + 34)], '#f5f2e8');
  }
  // Edge lights, lit amber for the dawn arrival.
  for (let z = -hl; z <= hl; z += 56) {
    for (const side of [-1, 1]) {
      const p = project(RUNWAY.x + side * (hw + 5), y + 2, RUNWAY.z + z);
      if (!p) continue;
      const r = clamp(p.scale * 1.6, 1.2, 6);
      ctx.fillStyle = Math.sin(time * 3 + z) > -0.4 ? '#ffd27a' : '#b98a3e';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  // PAPI-style glide lights beside the threshold.
  for (let i = 0; i < 4; i++) {
    const p = project(RUNWAY.x - hw - 26, y + 3, RUNWAY.z - hl + 90 + i * 14);
    if (!p) continue;
    ctx.fillStyle = i < 2 ? '#ff5a4e' : '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 2, 2, 7), 0, Math.PI * 2); ctx.fill();
  }
}

function drawRing(ctx, project, ring, active, time) {
  const pts = [];
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    // Ring faces the course direction roughly north; tilt for readability.
    pts.push(project(
      ring.x + Math.cos(a) * ring.radius,
      ring.y + Math.sin(a) * ring.radius,
      ring.z + Math.sin(a) * 6,
    ));
  }
  if (pts.some((p) => !p)) return;
  const pulse = active ? 1 + Math.sin(time * 4) * 0.25 : 1;
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.strokeStyle = ring.taken ? 'rgba(140,220,180,0.5)'
    : active ? `rgba(255,179,71,${0.95 * pulse})` : 'rgba(255,220,170,0.55)';
  ctx.lineWidth = clamp(pts[0].scale * (active ? 3.2 : 2), 2, 14);
  ctx.stroke();
  if (active) {
    const c = project(ring.x, ring.y + ring.radius + 26, ring.z);
    if (c) {
      ctx.fillStyle = '#fff6e3';
      ctx.font = `bold ${clamp(c.scale * 15, 15, 34)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`RING ${ring.id}`, c.x, c.y);
    }
    // Beacon pillar so the next ring reads from far off.
    const top = project(ring.x, ring.y + 260, ring.z);
    const bot = project(ring.x, Math.max(terrainHeight(ring.x, ring.z), 0), ring.z);
    if (top && bot) {
      ctx.strokeStyle = 'rgba(255,179,71,0.35)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 12]);
      ctx.beginPath(); ctx.moveTo(bot.x, bot.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

function drawTownAndLighthouse(ctx, project, cam, time) {
  const items = [];
  for (const house of HOUSES) {
    const d = Math.hypot(house.x - cam.x, house.z - cam.z);
    if (d < 2600) items.push({ ...house, d, kind: 'house' });
  }
  items.sort((a, b) => b.d - a.d);
  for (const house of items) {
    const base = project(house.x, house.h, house.z);
    const top = project(house.x, house.h + house.tall, house.z);
    if (!base || !top) continue;
    const w = clamp(base.scale * house.w, 2, 90);
    const hgt = Math.max(2, base.y - top.y);
    ctx.fillStyle = house.hue;
    ctx.fillRect(base.x - w / 2, top.y, w, hgt);
    ctx.fillStyle = house.roof;
    ctx.beginPath();
    ctx.moveTo(base.x - w * 0.62, top.y);
    ctx.lineTo(base.x, top.y - hgt * 0.42);
    ctx.lineTo(base.x + w * 0.62, top.y);
    ctx.closePath(); ctx.fill();
    // Lit windows: the town is waking up.
    ctx.fillStyle = 'rgba(255,205,110,0.95)';
    const cols = Math.max(1, Math.floor(w / 16));
    for (let i = 0; i < cols; i++) {
      ctx.fillRect(base.x - w / 2 + 4 + i * 16, top.y + hgt * 0.35, 5, 7);
    }
  }
  // Lighthouse with a sweeping beam.
  const lb = project(LIGHTHOUSE.x, Math.max(LIGHTHOUSE.base, 2), LIGHTHOUSE.z);
  const lt = project(LIGHTHOUSE.x, Math.max(LIGHTHOUSE.base, 2) + 86, LIGHTHOUSE.z);
  if (lb && lt) {
    const w = clamp(lb.scale * 17, 3, 60);
    for (let i = 0; i < 4; i++) {
      const y0 = lerp(lb.y, lt.y, i / 4), y1 = lerp(lb.y, lt.y, (i + 1) / 4);
      ctx.fillStyle = i % 2 ? '#c94f42' : '#f7f3e8';
      ctx.fillRect(lb.x - w / 2 + i * w * 0.05, y1, w - i * w * 0.1, y0 - y1);
    }
    ctx.fillStyle = '#2c3540';
    ctx.fillRect(lt.x - w * 0.42, lt.y - 14, w * 0.84, 16);
    const beamA = time * 0.55;
    const beamEnd = project(
      LIGHTHOUSE.x + Math.sin(beamA) * 900, Math.max(LIGHTHOUSE.base, 2) + 70,
      LIGHTHOUSE.z + Math.cos(beamA) * 900,
    );
    if (beamEnd) {
      const grad = ctx.createLinearGradient(lt.x, lt.y, beamEnd.x, beamEnd.y);
      grad.addColorStop(0, 'rgba(255,240,190,0.55)');
      grad.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = clamp(lb.scale * 9, 3, 26);
      ctx.beginPath(); ctx.moveTo(lt.x, lt.y - 6); ctx.lineTo(beamEnd.x, beamEnd.y); ctx.stroke();
    }
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(lt.x, lt.y - 6, clamp(lb.scale * 5, 3, 12), 0, Math.PI * 2); ctx.fill();
  }
}

function drawTrees(ctx, project, cam) {
  const trees = treesNear(cam.x, cam.z, 1500)
    .map((t) => ({ ...t, d: Math.hypot(t.x - cam.x, t.z - cam.z) }))
    .sort((a, b) => b.d - a.d);
  for (const tree of trees) {
    const base = project(tree.x, tree.h, tree.z);
    const top = project(tree.x, tree.h + 26 * tree.s, tree.z);
    if (!base || !top) continue;
    const w = clamp(base.scale * 13 * tree.s, 1.5, 44);
    ctx.fillStyle = tree.d > 900 ? 'rgba(52,96,62,0.75)' : '#2f6b45';
    ctx.beginPath();
    ctx.moveTo(base.x - w / 2, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.lineTo(base.x + w / 2, base.y);
    ctx.closePath(); ctx.fill();
  }
}

export function drawAircraft(ctx, state, time, cockpit) {
  const cx = VIEW.width / 2;
  const cy = cockpit ? VIEW.height * 0.66 : VIEW.height * 0.62;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-state.roll * 0.85);
  const bob = Math.sin(time * 7) * (state.airborne ? 2.2 : 0.6);
  ctx.translate(0, bob);
  if (!cockpit) {
    // Shadow-side fuselage, cream and teal Dawnpost livery.
    const body = ctx.createLinearGradient(0, -46, 0, 40);
    body.addColorStop(0, '#fff6e3');
    body.addColorStop(0.55, '#f0dfC0');
    body.addColorStop(1, '#14555a');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 58, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wings with coral tips and lit nav lights.
    for (const side of [-1, 1]) {
      const wing = ctx.createLinearGradient(side * 20, 0, side * 235, 0);
      wing.addColorStop(0, '#f6ead2');
      wing.addColorStop(0.82, '#e8d3ac');
      wing.addColorStop(1, '#ff7a59');
      ctx.fillStyle = wing;
      ctx.beginPath();
      ctx.moveTo(side * 18, -16);
      ctx.lineTo(side * 238, 26);
      ctx.lineTo(side * 246, 44);
      ctx.lineTo(side * 22, 30);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = side < 0 ? '#ff4d4d' : '#39e07a';
      ctx.beginPath(); ctx.arc(side * 242, 38, 6, 0, Math.PI * 2); ctx.fill();
      const glow = ctx.createRadialGradient(side * 242, 38, 2, side * 242, 38, 30);
      glow.addColorStop(0, side < 0 ? 'rgba(255,77,77,0.5)' : 'rgba(57,224,122,0.5)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(side * 242 - 32, 6, 64, 64);
    }
    // Tailplane and fin with the post horn mark.
    ctx.fillStyle = '#14555a';
    ctx.beginPath();
    ctx.moveTo(-78, 58); ctx.lineTo(78, 58); ctx.lineTo(64, 76); ctx.lineTo(-64, 76);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff7a59';
    ctx.beginPath();
    ctx.moveTo(-7, 34); ctx.lineTo(7, 34); ctx.lineTo(5, 78); ctx.lineTo(-5, 78);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff6e3';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✉', 0, 64);
    // Canopy glass with dawn reflection.
    const glass = ctx.createLinearGradient(-18, -52, 18, -6);
    glass.addColorStop(0, '#bfe3f2');
    glass.addColorStop(0.5, '#4d7fa8');
    glass.addColorStop(1, '#274b6b');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.ellipse(0, -30, 19, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,210,0.75)';
    ctx.beginPath();
    ctx.ellipse(-7, -42, 6, 14, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Spinning prop disc at the nose.
    if (state.throttle > 0.03 || state.speed > 4) {
      ctx.strokeStyle = 'rgba(240,240,235,0.35)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, -62, 52, 13, Math.sin(time * 40) * 0.12, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Exhaust shimmer and parcel panniers.
    ctx.fillStyle = '#8a5a44';
    ctx.fillRect(-52, 18, 26, 20);
    ctx.fillRect(26, 18, 26, 20);
    ctx.fillStyle = '#fff6e3';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('POST', -39, 33);
    ctx.fillText('POST', 39, 33);
    if (state.gearDown) {
      ctx.strokeStyle = '#2c3540';
      ctx.lineWidth = 6;
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(side * 26, 34); ctx.lineTo(side * 40, 66); ctx.stroke();
        ctx.fillStyle = '#1c242e';
        ctx.beginPath(); ctx.ellipse(side * 42, 72, 10, 14, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.restore();
}

export function renderScene(ctx, state, time, cockpit) {
  const cam = makeCamera(state);
  if (cockpit) { cam.y = state.pos.y + 4; cam.x = state.pos.x; cam.z = state.pos.z; }
  const project = projector(cam);
  drawSky(ctx, cam, time);
  drawSea(ctx, project, cam, time);
  drawTerrain(ctx, project, cam);
  drawRunway(ctx, project, time);
  drawTownAndLighthouse(ctx, project, cam, time);
  drawTrees(ctx, project, cam);
  // Far rings first so the active ring sits on top.
  const ordered = [...state.rings].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const ring of ordered) {
    drawRing(ctx, project, ring, ring.id === state.nextRing + 1, time);
  }
  // Ground shadow helps judge height on approach.
  if (!cockpit && state.pos.y < 320) {
    const ground = Math.max(terrainHeight(state.pos.x, state.pos.z), 0);
    const shadow = project(state.pos.x + 26, ground + 1, state.pos.z + 18);
    if (shadow) {
      ctx.fillStyle = 'rgba(10,30,40,0.32)';
      ctx.beginPath();
      ctx.ellipse(shadow.x, shadow.y, clamp(shadow.scale * 30, 8, 90),
        clamp(shadow.scale * 8, 3, 22), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawAircraft(ctx, state, time, cockpit);
  return project;
}
