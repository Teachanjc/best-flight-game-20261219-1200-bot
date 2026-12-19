import { ISLANDS, STRIPS, LIGHTHOUSE, CLOUDS, stripEnds, terrainHeight } from './terrain.js';

const W = 1280;
const H = 720;

export function project(plane, x, z, alt) {
  const dx = x - plane.x;
  const dz = z - plane.z;
  const fwd = dx * Math.sin(plane.heading) + dz * Math.cos(plane.heading);
  const right = dx * Math.cos(plane.heading) - dz * Math.sin(plane.heading);
  if (fwd < 12) return null;
  const scale = 1100 / fwd;
  const horizonY = 330 - plane.pitch * 700;
  const sx = 640 + right * scale;
  const sy = horizonY + (plane.alt - alt) * scale * 0.85;
  return { x: sx, y: sy, scale, dist: fwd };
}

function skyGradient(ctx, horizonY) {
  const g = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
  g.addColorStop(0, '#2b1d4e');
  g.addColorStop(0.45, '#7a3b5e');
  g.addColorStop(0.8, '#e08a3c');
  g.addColorStop(1, '#f7c46a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, horizonY + 40);
}

function drawSun(ctx, horizonY, t) {
  const sx = 990 - t * 2;
  const sy = horizonY - 58;
  const g = ctx.createRadialGradient(sx, sy, 6, sx, sy, 90);
  g.addColorStop(0, 'rgba(255,236,170,0.95)');
  g.addColorStop(0.35, 'rgba(255,190,90,0.55)');
  g.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(sx, sy, 30, 0, Math.PI * 2);
  ctx.fill();
}

function drawRidges(ctx, plane, horizonY) {
  for (let layer = 0; layer < 3; layer++) {
    const base = horizonY - 8 - layer * 26;
    const amp = 26 - layer * 6;
    const speed = 0.35 + layer * 0.3;
    ctx.fillStyle = ['rgba(46,32,72,0.85)', 'rgba(38,52,66,0.9)', 'rgba(28,66,58,0.95)'][layer];
    ctx.beginPath();
    ctx.moveTo(0, H * 0.62);
    ctx.lineTo(0, base);
    for (let x = 0; x <= W; x += 32) {
      const y = base - Math.abs(Math.sin(x * 0.006 + plane.heading * 7 * speed + layer * 2.1)) * amp
        - Math.sin(x * 0.013 - plane.heading * 11 * speed + layer) * 8;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H * 0.62);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSea(ctx, horizonY, t, plane) {
  const g = ctx.createLinearGradient(0, horizonY, 0, H);
  g.addColorStop(0, '#1d5f6b');
  g.addColorStop(0.5, '#0e3d4d');
  g.addColorStop(1, '#082a38');
  ctx.fillStyle = g;
  ctx.fillRect(0, horizonY, W, H - horizonY);
  ctx.strokeStyle = 'rgba(255,200,120,0.20)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 9; i++) {
    const y = horizonY + 26 + i * 42;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 40) {
      const yy = y + Math.sin(x * 0.02 + t * 1.4 + i * 1.7 + plane.heading * 6) * 3;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
}

function drawClouds(ctx, plane, t) {
  ctx.fillStyle = 'rgba(255,214,170,0.5)';
  for (const c of CLOUDS) {
    const p = project(plane, c.x, c.z, c.alt);
    if (!p || p.y > 420) continue;
    const s = p.scale;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, c.size * s * 0.5, c.size * s * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.x + c.size * s * 0.28, p.y + 4, c.size * s * 0.32, c.size * s * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawIslands(ctx, plane) {
  for (const isl of ISLANDS) {
    const ground = terrainHeight(isl.x, isl.z);
    const p = project(plane, isl.x, isl.z, 0);
    if (!p) continue;
    const rx = isl.radius * p.scale;
    const ry = Math.max(6, rx * 0.24);
    if (p.y - ry > H + 40 || p.x + rx < -40 || p.x - rx > W + 40) continue;
    const g = ctx.createLinearGradient(p.x, p.y - ry, p.x, p.y + ry);
    g.addColorStop(0, '#2e6b34');
    g.addColorStop(0.6, '#1d4a26');
    g.addColorStop(1, '#123420');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,150,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    const peak = project(plane, isl.x, isl.z, ground);
    if (peak) {
      ctx.fillStyle = '#3d7d3a';
      ctx.beginPath();
      ctx.moveTo(peak.x - rx * 0.45, peak.y + ry * 0.5);
      ctx.lineTo(peak.x, peak.y - ry * 0.9);
      ctx.lineTo(peak.x + rx * 0.45, peak.y + ry * 0.5);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawStrips(ctx, plane, t) {
  for (const strip of STRIPS) {
    const ends = stripEnds(strip);
    const pa = project(plane, ends.a.x, ends.a.z, terrainHeight(ends.a.x, ends.a.z));
    const pb = project(plane, ends.b.x, ends.b.z, terrainHeight(ends.b.x, ends.b.z));
    if (!pa || !pb) continue;
    const wdt = Math.max(2, strip.width * pa.scale * 0.5);
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len * wdt;
    const ny = dx / len * wdt;
    ctx.fillStyle = '#c9a25e';
    ctx.beginPath();
    ctx.moveTo(pa.x + nx, pa.y + ny);
    ctx.lineTo(pb.x + nx, pb.y + ny);
    ctx.lineTo(pb.x - nx, pb.y - ny);
    ctx.lineTo(pa.x - nx, pa.y - ny);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f7e3a1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
    const glow = 0.6 + 0.4 * Math.sin(t * 4);
    ctx.fillStyle = `rgba(255,190,80,${glow})`;
    for (let i = 0; i <= 4; i++) {
      const fx = pa.x + (pb.x - pa.x) * i / 4;
      const fy = pa.y + (pb.y - pa.y) * i / 4;
      ctx.beginPath();
      ctx.arc(fx, fy - wdt * 0.4, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx, fy + wdt * 0.4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawLighthouse(ctx, plane, t) {
  const p = project(plane, LIGHTHOUSE.x, LIGHTHOUSE.z, 0);
  if (!p) return;
  const h = LIGHTHOUSE.height * p.scale;
  if (h < 4) return;
  ctx.fillStyle = '#f4ead2';
  ctx.fillRect(p.x - 3, p.y - h, 7, h);
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(p.x - 3, p.y - h * 0.72, 7, h * 0.18);
  ctx.fillRect(p.x - 3, p.y - h * 0.36, 7, h * 0.18);
  const ang = t * 0.9;
  const bx = Math.cos(ang) * 260 * p.scale;
  ctx.fillStyle = 'rgba(255,240,180,0.28)';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - h);
  ctx.lineTo(p.x + bx, p.y - h - 26 * p.scale);
  ctx.lineTo(p.x + bx, p.y - h + 26 * p.scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(p.x, p.y - h, 4, 0, Math.PI * 2);
  ctx.fill();
}

export function drawRings(ctx, plane, missions, t) {
  for (const ring of missions.rings) {
    if (ring.hit) continue;
    const p = project(plane, ring.x, ring.z, ring.alt);
    if (!p) continue;
    const r = 62 * p.scale;
    if (r < 3 || r > 900) continue;
    const pulse = 0.75 + 0.25 * Math.sin(t * 5);
    ctx.strokeStyle = `rgba(255,214,110,${pulse})`;
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,140,60,${pulse * 0.8})`;
    ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.82, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPlane(ctx, plane, t, ox, oy) {
  const cx = ox === undefined ? 640 : ox;
  const cy = oy === undefined ? 400 : oy;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 96, 90, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.9);
  const bob = Math.sin(t * 2.2) * 1.5;
  ctx.translate(0, bob);
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b8302e';
  ctx.beginPath();
  ctx.ellipse(0, -58, 10, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4d47c';
  ctx.beginPath();
  ctx.ellipse(0, 6, 86, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9a83c';
  ctx.beginPath();
  ctx.ellipse(0, 6, 86, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath();
  ctx.moveTo(-14, 52);
  ctx.lineTo(0, 78);
  ctx.lineTo(14, 52);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8fd3e8';
  ctx.beginPath();
  ctx.ellipse(0, -30, 11, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  const prop = 0.5 + 0.5 * Math.sin(t * 40);
  ctx.strokeStyle = `rgba(240,240,240,${0.25 + prop * 0.3})`;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, -74, 10, 30, 0, 0, Math.PI * 2);
  ctx.stroke();
  const beacon = 0.5 + 0.5 * Math.sin(t * 6);
  ctx.fillStyle = `rgba(255,60,50,${beacon})`;
  ctx.beginPath();
  ctx.arc(-16, 40, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(16, 40, 4, 0, Math.PI * 2);
  ctx.fill();
  const glow = ctx.createRadialGradient(0, 74, 2, 0, 74, 26);
  glow.addColorStop(0, 'rgba(255,190,90,0.85)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 74, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffdf8a';
  ctx.beginPath();
  ctx.arc(0, 74, 6, 0, Math.PI * 2);
  ctx.fill();
  if (plane.gearDown) {
    ctx.fillStyle = '#2c2c2c';
    ctx.fillRect(-12, 58, 5, 14);
    ctx.fillRect(7, 58, 5, 14);
  }
  ctx.restore();
}

function drawDial(ctx, x, y, r, label, value, max, color) {
  ctx.fillStyle = 'rgba(10,14,22,0.85)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f7c46a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  const a = -Math.PI * 0.75 + (value / max) * Math.PI * 1.5;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6));
  ctx.stroke();
  ctx.fillStyle = '#f7e3a1';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r + 14);
}

function drawInstruments(ctx, plane, missions) {
  ctx.fillStyle = 'rgba(8,12,20,0.88)';
  ctx.fillRect(0, 636, W, 84);
  ctx.strokeStyle = '#f7c46a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 636);
  ctx.lineTo(W, 636);
  ctx.stroke();
  drawDial(ctx, 90, 676, 30, 'ALT', plane.alt, 420, '#8fd3e8');
  drawDial(ctx, 190, 676, 30, 'SPD', plane.speed, 150, '#8fe89a');
  drawDial(ctx, 290, 676, 30, 'VSI', Math.max(0, Math.min(40, plane.vspeed + 20)), 40, '#f7c46a');
  ctx.fillStyle = '#f7e3a1';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const hdg = Math.round(((plane.heading * 180 / Math.PI) % 360 + 360) % 360);
  ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°`, 430, 668);
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(dirs[Math.round(hdg / 45) % 8], 430, 690);
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('FUEL', 560, 664);
  ctx.fillStyle = '#233';
  ctx.fillRect(560, 672, 180, 12);
  ctx.fillStyle = plane.fuel < 25 ? '#e84c3d' : '#8fe89a';
  ctx.fillRect(560, 672, 180 * plane.fuel / 100, 12);
  ctx.fillStyle = '#f7e3a1';
  ctx.fillText(`${Math.round(plane.fuel)}%`, 748, 683);
  ctx.fillText('DAMAGE', 560, 706);
  ctx.fillStyle = '#233';
  ctx.fillRect(640, 696, 100, 10);
  ctx.fillStyle = plane.damage > 60 ? '#e84c3d' : '#e08a3c';
  ctx.fillRect(640, 696, 100 * plane.damage / 100, 10);
  ctx.fillStyle = '#f7e3a1';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`GEAR ${plane.gearDown ? 'DOWN' : 'UP'}`, 830, 668);
  ctx.fillText(`FLAPS ${plane.flaps ? 'OUT' : 'IN'}`, 830, 690);
  ctx.fillText(`MISSION ${missions.index + 1}/3`, 1000, 668);
  ctx.fillText(`SCORE ${missions.score}`, 1000, 690);
  if (plane.damage > 60) {
    ctx.fillStyle = '#ff5040';
    ctx.beginPath();
    ctx.arc(1190, 676, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', 1190, 681);
  }
}

function drawHud(ctx, plane, missions, t) {
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.fillRect(16, 14, 250, 96);
  ctx.strokeStyle = 'rgba(247,196,106,0.7)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(16, 14, 250, 96);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`ALT ${Math.round(plane.alt)}`, 28, 46);
  ctx.fillText(`SPD ${Math.round(plane.speed)}`, 28, 78);
  const hdg = Math.round(((plane.heading * 180 / Math.PI) % 360 + 360) % 360);
  ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°`, 28, 106);
  ctx.fillStyle = '#f7e3a1';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(missionObjectiveText(missions), 640, 34);
  if (missions.index === 0) {
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = missions.timer < 30 ? '#ff6b5e' : '#ffe9a8';
    ctx.fillText(`${Math.ceil(missions.timer)}s`, 640, 62);
  }
  if (missions.messageTimer > 0) {
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(missions.message, 640, 96);
  }
  if (missions.autopilot) {
    ctx.fillStyle = 'rgba(8,12,20,0.72)';
    ctx.fillRect(1150, 16, 118, 26);
    ctx.strokeStyle = 'rgba(143,232,154,0.7)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(1150, 16, 118, 26);
    ctx.fillStyle = '#8fe89a';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('AUTOPILOT', 1260, 34);
  }
}

function missionObjectiveText(missions) {
  if (missions.index === 0) return `Ring Run — ${5 - missions.ringsHit} rings left`;
  if (missions.index === 1) return missions.leg === 'toAlder' ? 'Parcel 1 — land on Alder strip' : 'Parcel 2 — land on Brine strip';
  return missions.keeper ? 'Storm Rescue — bring the keeper home' : 'Storm Rescue — land at Lighthouse strip';
}

function drawCenter(ctx, lines, accent) {
  ctx.fillStyle = 'rgba(8,12,20,0.82)';
  ctx.fillRect(290, 150, 700, 340);
  ctx.strokeStyle = '#f7c46a';
  ctx.lineWidth = 2;
  ctx.strokeRect(290, 150, 700, 340);
  ctx.textAlign = 'center';
  let y = 205;
  for (const line of lines) {
    ctx.fillStyle = line.color || '#f7e3a1';
    ctx.font = line.font || 'bold 22px system-ui, sans-serif';
    ctx.fillText(line.text, 640, y);
    y += line.gap || 44;
  }
  if (accent) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(accent, 640, y + 8);
  }
}

export function render(ctx, plane, missions, state, t) {
  const horizonY = 330 - plane.pitch * 700;
  skyGradient(ctx, horizonY);
  drawSun(ctx, horizonY, t);
  drawRidges(ctx, plane, horizonY);
  drawSea(ctx, horizonY, t, plane);
  drawClouds(ctx, plane, t);
  drawIslands(ctx, plane);
  drawStrips(ctx, plane, t);
  drawLighthouse(ctx, plane, t);
  if (state === 'fly' || state === 'paused') drawRings(ctx, plane, missions, t);
  if (state === 'title') drawPlane(ctx, plane, t, 1060, 440);
  else drawPlane(ctx, plane, t);
  drawInstruments(ctx, plane, missions);
  if (state === 'fly' || state === 'paused') drawHud(ctx, plane, missions, t);

  if (state === 'title') {
    drawCenter(ctx, [
      { text: 'SKYLANTERN AIRMAIL', font: 'bold 52px system-ui, sans-serif', color: '#ffe9a8', gap: 70 },
      { text: '天燈空郵 — a bush-pilot courier over lantern-lit islands', font: '20px system-ui, sans-serif', gap: 46 },
      { text: 'W/S throttle · arrows or mouse steer · G gear · F flaps · A autopilot', font: '17px system-ui, sans-serif', gap: 40 },
      { text: 'Fly the rings, deliver the parcels, rescue the keeper.', font: '17px system-ui, sans-serif', gap: 60 },
      { text: '▶  CLICK OR PRESS ENTER TO BEGIN', font: 'bold 24px system-ui, sans-serif', color: '#8fe89a' },
    ]);
  }
  if (state === 'paused') {
    drawCenter(ctx, [
      { text: 'PAUSED', font: 'bold 44px system-ui, sans-serif', color: '#ffe9a8', gap: 60 },
      { text: 'Press P to keep flying', font: '20px system-ui, sans-serif' },
    ]);
  }
  if (state === 'card') {
    drawCenter(ctx, [
      { text: `MISSION ${missions.index + 1} COMPLETE`, font: 'bold 40px system-ui, sans-serif', color: '#8fe89a', gap: 56 },
      { text: `Score ${missions.score} · Fuel left ${Math.round(plane.fuel)}%`, font: '22px system-ui, sans-serif', gap: 46 },
      { text: missions.index === 0 ? `Rings hit ${missions.ringsHit} of 5` : missions.index === 1 ? `Parcels delivered ${missions.parcels} of 2` : 'Keeper safe aboard', font: '20px system-ui, sans-serif', gap: 60 },
      { text: '▶  PRESS ENTER FOR THE NEXT MISSION', font: 'bold 22px system-ui, sans-serif', color: '#8fe89a' },
    ]);
  }
  if (state === 'done') {
    drawCenter(ctx, [
      { text: 'ALL MISSIONS COMPLETE', font: 'bold 40px system-ui, sans-serif', color: '#8fe89a', gap: 56 },
      { text: `Total score ${missions.score}`, font: '26px system-ui, sans-serif', gap: 46 },
      { text: `Rings ${missions.ringsHit}/5 · Parcels ${missions.parcels}/2 · Keeper home`, font: '20px system-ui, sans-serif', gap: 46 },
      { text: `Fuel left ${Math.round(plane.fuel)}% · Damage ${Math.round(plane.damage)}%`, font: '20px system-ui, sans-serif', gap: 60 },
      { text: '▶  FLY AGAIN — PRESS R', font: 'bold 22px system-ui, sans-serif', color: '#8fe89a' },
    ]);
  }
  if (state === 'crash') {
    drawCenter(ctx, [
      { text: 'CRASHED', font: 'bold 48px system-ui, sans-serif', color: '#ff6b5e', gap: 60 },
      { text: missions.crashCause || 'The sortie ended in the drink.', font: '22px system-ui, sans-serif', gap: 46 },
      { text: `Score ${missions.score} · Mission ${missions.index + 1} of 3`, font: '20px system-ui, sans-serif', gap: 60 },
      { text: '▶  TRY AGAIN — PRESS R', font: 'bold 22px system-ui, sans-serif', color: '#8fe89a' },
    ]);
  }
}
