import { createPlane, resetPlane, stepPlane } from './plane.js';
import { createMissions, missionTarget, stepMissions, advanceMission, landingCrash } from './missions.js';
import { stripById, onStrip, terrainHeight, STRIPS } from './terrain.js';
import { render } from './render.js';

export function createGame(canvas) {
  const ctx = canvas.getContext('2d');
  const plane = createPlane();
  const missions = createMissions();
  missions.autopilot = false;
  missions.crashCause = '';
  const game = {
    canvas,
    ctx,
    plane,
    missions,
    state: 'title',
    t: 0,
    wind: 4,
    keys: {},
    mouse: { x: 640, y: 360, active: false },
    audio: null,
    humOsc: null,
    humGain: null,
    started: false,
  };
  return game;
}

function spotForMission(missions) {
  if (missions.index === 0) return { x: 0, z: 140, heading: 0 };
  if (missions.index === 1) return { x: 0, z: 140, heading: 0 };
  return { x: 0, z: 140, heading: 0 };
}

export function startMission(game) {
  const spot = spotForMission(game.missions);
  resetPlane(game.plane, spot);
  game.plane.alt = terrainHeight(spot.x, spot.z) + 2;
  game.state = 'fly';
  game.started = true;
}

export function restartGame(game) {
  game.missions = createMissions();
  game.missions.autopilot = false;
  game.missions.crashCause = '';
  startMission(game);
}

export function restartMission(game) {
  const m = game.missions;
  m.crashCause = '';
  m.landedTimer = 0;
  m.message = '';
  m.messageTimer = 0;
  if (m.index === 0) {
    m.ringsHit = 0;
    m.timer = 150;
    for (const ring of m.rings) ring.hit = false;
  }
  if (m.index === 1) {
    m.parcels = 0;
    m.delivered = { alder: false, brine: false };
    m.leg = 'toAlder';
  }
  if (m.index === 2) {
    m.keeper = false;
  }
  startMission(game);
}

function initAudio(game) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    game.audio = new AC();
    game.humOsc = game.audio.createOscillator();
    game.humOsc.type = 'sawtooth';
    game.humOsc.frequency.value = 55;
    game.humGain = game.audio.createGain();
    game.humGain.gain.value = 0;
    game.humOsc.connect(game.humGain);
    game.humGain.connect(game.audio.destination);
    game.humOsc.start();
  } catch (e) {
    game.audio = null;
  }
}

function chime(game, good) {
  if (!game.audio) return;
  try {
    const o = game.audio.createOscillator();
    const g = game.audio.createGain();
    o.type = 'sine';
    o.frequency.value = good ? 880 : 140;
    g.gain.setValueAtTime(0.12, game.audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, game.audio.currentTime + 0.5);
    o.connect(g);
    g.connect(game.audio.destination);
    o.start();
    o.stop(game.audio.currentTime + 0.5);
  } catch (e) {
    return;
  }
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function autopilotInput(game, dt) {
  const plane = game.plane;
  const missions = game.missions;
  const target = missionTarget(missions);
  const input = { throttleDelta: 0, bank: 0, pitch: 0 };
  if (!target) return input;
  const dx = target.x - plane.x;
  const dz = target.z - plane.z;
  const dist = Math.hypot(dx, dz);
  const wantHeading = Math.atan2(dx, dz);
  const hdiff = angleDiff(wantHeading, plane.heading);
  input.bank = Math.max(-0.8, Math.min(0.8, hdiff * 1.4));

  const onGround = plane.onGround;
  if (target.kind === 'strip') {
    const strip = stripById(target.id);
    const ground = terrainHeight(target.x, target.z);
    if (onGround) {
      const onTarget = onStrip(plane.x, plane.z, strip);
      let shouldStop = false;
      if (onTarget && target.id === 'alder' && !missions.delivered.alder) shouldStop = true;
      if (onTarget && target.id === 'brine' && !missions.delivered.brine) shouldStop = true;
      if (onTarget && target.id === 'light' && !missions.keeper) shouldStop = true;
      if (onTarget && target.id === 'home' && missions.keeper) shouldStop = true;
      if (shouldStop) {
        input.throttleDelta = -1;
        input.pitch = 0;
        return input;
      }
      input.throttleDelta = 1;
      input.pitch = plane.speed > 62 ? 0.16 : 0;
      plane.gearDown = true;
      return input;
    }
    const hx = Math.sin(strip.heading);
    const hz = Math.cos(strip.heading);
    const along = (plane.x - strip.x) * hx + (plane.z - strip.z) * hz;
    const across = (plane.x - strip.x) * hz - (plane.z - strip.z) * hx;
    const direct = (along < -50 && along > -1100 && dist < 1050 && Math.abs(across) < 150)
      || (along >= -50 && along < 110 && Math.abs(across) < 60);
    let tx = strip.x;
    let tz = strip.z;
    let wantAlt = ground + 2 + dist * 0.06;
    let wantSpeed = 62;
    if (!direct) {
      tx = strip.x - hx * 800;
      tz = strip.z - hz * 800;
      wantAlt = ground + 60;
      wantSpeed = 95;
    } else {
      tx = strip.x + hx * (along + 150);
      tz = strip.z + hz * (along + 150);
      wantSpeed = 62;
    }
    const tdx = tx - plane.x;
    const tdz = tz - plane.z;
    const wantHeading = Math.atan2(tdx, tdz);
    const hdiff = angleDiff(wantHeading, plane.heading);
    input.bank = Math.max(-0.95, Math.min(0.95, hdiff * (direct ? 3.0 : 2.0)));
    if (direct && dist < 300) {
      const aboveLocal = plane.alt - terrainHeight(plane.x, plane.z);
      let p = (ground + 2 - plane.alt) * 0.03;
      if (aboveLocal > 4) p = Math.min(p, -0.08);
      else p = -0.10;
      input.pitch = Math.max(-0.20, Math.min(0.3, p));
    } else {
      input.pitch = Math.max(-0.25, Math.min(0.3, (wantAlt - plane.alt) * 0.015));
    }
    if (direct && dist < 150) {
      const above = plane.alt - terrainHeight(plane.x, plane.z);
      if (above < 15) input.pitch = Math.max(input.pitch, -0.13);
      else input.pitch = Math.max(input.pitch, -0.20);
    }
    if (dist < 550) {
      plane.gearDown = true;
      plane.flaps = true;
    }
    if (plane.speed > wantSpeed + 8) input.throttleDelta = -1;
    else if (plane.speed < wantSpeed - 8) input.throttleDelta = 0.8;
    return input;
  }

  const wantAlt = target.alt || 150;
  input.pitch = Math.max(-0.3, Math.min(0.3, (wantAlt - plane.alt) * 0.012));
  if (onGround) {
    input.throttleDelta = 1;
    input.pitch = plane.speed > 62 ? 0.18 : 0;
    return input;
  }
  input.throttleDelta = plane.speed > 118 ? -0.5 : plane.speed < 85 ? 0.7 : 0;
  return input;
}

function keyboardInput(game, dt) {
  const k = game.keys;
  const input = { throttleDelta: 0, bank: 0, pitch: 0 };
  if (k['KeyW']) input.throttleDelta += 0.9;
  if (k['KeyS']) input.throttleDelta -= 0.9;
  if (k['ArrowLeft']) input.bank -= 0.85;
  if (k['ArrowRight']) input.bank += 0.85;
  if (game.mouse.active) {
    const mx = (game.mouse.x - 640) / 640;
    const my = (game.mouse.y - 360) / 360;
    input.bank += Math.max(-1, Math.min(1, mx * 1.4));
    input.pitch += Math.max(-0.5, Math.min(0.5, -my * 0.45));
  }
  if (k['ArrowUp']) input.pitch += 0.3;
  if (k['ArrowDown']) input.pitch -= 0.3;
  input.bank = Math.max(-1, Math.min(1, input.bank));
  input.pitch = Math.max(-0.45, Math.min(0.45, input.pitch));
  return input;
}

function stepGame(game, dt) {
  const plane = game.plane;
  const missions = game.missions;
  let input;
  if (missions.autopilot) input = autopilotInput(game, dt);
  else input = keyboardInput(game, dt);
  const wind = missions.index === 2 ? 9 : 4;
  stepPlane(plane, input, dt, wind);
  if (plane.onGround) {
    for (const strip of STRIPS) {
      if (onStrip(plane.x, plane.z, strip)) {
        plane.fuel = Math.min(100, plane.fuel + 10 * dt);
        break;
      }
    }
  }

  const crash = landingCrash(plane);
  if (crash) {
    missions.crashCause = crash === 'hard landing'
      ? 'Landed too hard — gear up or sinking too fast.'
      : crash === 'ditched in the sea'
        ? 'Ditched in the sea — no strip under the wheels.'
        : 'Clipped a ridge — terrain wins again.';
    game.state = 'crash';
    chime(game, false);
    return;
  }
  if (plane.fuel <= 0 && !plane.onGround) {
    missions.crashCause = 'Out of fuel — the engine quit over open water.';
    game.state = 'crash';
    chime(game, false);
    return;
  }
  if (plane.damage >= 100) {
    missions.crashCause = 'Airframe gave up — too much overspeed damage.';
    game.state = 'crash';
    chime(game, false);
    return;
  }

  const result = stepMissions(missions, plane, dt);
  if (result.event === 'ring' || result.event === 'parcel' || result.event === 'pickup') {
    chime(game, true);
  }
  if (result.event === 'missionDone') {
    missions.score += Math.round(plane.fuel) * 2;
    if (missions.index >= 2) {
      game.state = 'done';
    } else {
      game.state = 'card';
    }
    chime(game, true);
    return;
  }
  if (result.event === 'timeout') {
    missions.crashCause = 'Out of time on the ring run — the clock beat you.';
    game.state = 'crash';
    chime(game, false);
    return;
  }
  if (game.audio && game.humGain) {
    game.humGain.gain.value = plane.onGround ? 0.015 : 0.02 + plane.throttle * 0.05;
    game.humOsc.frequency.value = 50 + plane.throttle * 70 + plane.speed * 0.2;
  }
}

export function tick(game, now) {
  const dt = Math.min(0.05, (now - game.t) / 1000 || 0.016);
  game.t = now;
  if (game.state === 'fly') stepGame(game, dt);
  render(game.ctx, game.plane, game.missions, game.state, now / 1000);
}

function hitButton(game, x, y) {
  return x >= 290 && x <= 990 && y >= 150 && y <= 490;
}

export function bindInput(game) {
  const canvas = game.canvas;
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    game.keys[e.code] = true;
    if (e.code === 'Enter') {
      if (game.state === 'title') {
        if (!game.audio) initAudio(game);
        startMission(game);
      } else if (game.state === 'card') {
        advanceMission(game.missions);
        startMission(game);
      }
    }
    if (e.code === 'KeyR' && game.state === 'crash') restartMission(game);
    if (e.code === 'KeyR' && game.state === 'done') restartGame(game);
    if (e.code === 'KeyP' && game.state === 'fly') game.state = 'paused';
    else if (e.code === 'KeyP' && game.state === 'paused') game.state = 'fly';
    if (e.code === 'KeyG' && game.state === 'fly') game.plane.gearDown = !game.plane.gearDown;
    if (e.code === 'KeyF' && game.state === 'fly') game.plane.flaps = !game.plane.flaps;
    if (e.code === 'KeyA' && game.state === 'fly') {
      game.missions.autopilot = !game.missions.autopilot;
    }
  });
  window.addEventListener('keyup', (e) => {
    game.keys[e.code] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    game.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    game.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
    game.mouse.active = true;
  });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    if (game.state === 'title' && hitButton(game, x, y)) {
      if (!game.audio) initAudio(game);
      startMission(game);
    } else if (game.state === 'card' && hitButton(game, x, y)) {
      advanceMission(game.missions);
      startMission(game);
    } else if (game.state === 'crash' && hitButton(game, x, y)) {
      restartMission(game);
    } else if (game.state === 'done' && hitButton(game, x, y)) {
      restartGame(game);
    }
  });
}

export function debugState(game) {
  const target = missionTarget(game.missions);
  let ringDist = -1;
  if (target && target.kind === 'ring') {
    ringDist = Math.round(Math.hypot(target.x - game.plane.x, target.z - game.plane.z, target.alt - game.plane.alt));
  }
  return {
    state: game.state,
    mission: game.missions.index,
    ringsHit: game.missions.ringsHit,
    ringDist,
    parcels: game.missions.parcels,
    keeper: game.missions.keeper,
    leg: game.missions.leg,
    alt: Math.round(game.plane.alt),
    speed: Math.round(game.plane.speed),
    fuel: Math.round(game.plane.fuel),
    damage: Math.round(game.plane.damage),
    onGround: game.plane.onGround,
    gearDown: game.plane.gearDown,
    autopilot: game.missions.autopilot,
    x: Math.round(game.plane.x),
    z: Math.round(game.plane.z),
    score: game.missions.score,
  };
}
