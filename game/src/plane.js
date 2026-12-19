import { terrainHeight } from './terrain.js';

export const MAX_SPEED = 150;
export const STALL_SPEED = 48;
export const MAX_ALT = 420;

export function createPlane() {
  return {
    x: 0,
    z: 140,
    heading: 0,
    speed: 0,
    alt: 4,
    pitch: 0,
    roll: 0,
    throttle: 0,
    fuel: 100,
    damage: 0,
    gearDown: true,
    flaps: false,
    onGround: true,
    vspeed: 0,
    bankTarget: 0,
    pitchTarget: 0,
    airborne: false,
    justLanded: false,
    impactVspeed: 0,
  };
}

export function resetPlane(plane, spot) {
  plane.x = spot.x;
  plane.z = spot.z;
  plane.heading = spot.heading;
  plane.speed = 0;
  plane.alt = terrainHeight(spot.x, spot.z) + 2;
  plane.pitch = 0;
  plane.roll = 0;
  plane.throttle = 0;
  plane.fuel = 100;
  plane.damage = 0;
  plane.gearDown = true;
  plane.flaps = false;
  plane.onGround = true;
  plane.vspeed = 0;
  plane.airborne = false;
}

export function stepPlane(plane, input, dt, wind) {
  const prevAlt = plane.alt;
  plane.justLanded = false;
  plane.throttle = Math.max(0, Math.min(1, plane.throttle + input.throttleDelta * dt));
  const targetSpeed = plane.throttle * MAX_SPEED;
  const accel = plane.onGround ? 26 : 14;
  plane.speed += Math.max(-30 * dt, Math.min(accel * dt, targetSpeed - plane.speed));
  if (plane.speed < 0) plane.speed = 0;

  const bankRate = 1.6;
  plane.roll += Math.max(-bankRate * dt, Math.min(bankRate * dt, input.bank - plane.roll));
  const pitchRate = 1.1;
  plane.pitch += Math.max(-pitchRate * dt, Math.min(pitchRate * dt, input.pitch - plane.pitch));

  const turnRate = plane.roll * (0.28 + plane.speed / 260);
  plane.heading += turnRate * dt;

  const stalled = plane.speed < STALL_SPEED && !plane.onGround;
  let climb = Math.sin(plane.pitch) * plane.speed * 0.85;
  if (stalled) climb -= 26;
  if (plane.flaps && plane.speed < 90) climb += 1.5;
  plane.alt += climb * dt;
  plane.vspeed = (plane.alt - prevAlt) / Math.max(dt, 0.001);

  const forwardX = Math.sin(plane.heading);
  const forwardZ = Math.cos(plane.heading);
  const gust = wind * Math.sin(plane.z * 0.004 + plane.x * 0.002);
  plane.x += (forwardX * plane.speed + gust) * dt;
  plane.z += forwardZ * plane.speed * dt;

  const burn = (0.10 + plane.throttle * 0.45) * dt;
  plane.fuel = Math.max(0, plane.fuel - burn);
  if (plane.throttle > 0.92 && plane.pitch < -0.22 && plane.speed > 132) {
    plane.damage = Math.min(100, plane.damage + 9 * dt);
  }

  const ground = terrainHeight(plane.x, plane.z);
  if (plane.alt <= ground + 2) {
    if (plane.vspeed <= 0 || plane.speed < 8) {
      if (!plane.onGround) {
        plane.justLanded = true;
        plane.impactVspeed = plane.vspeed;
      }
      plane.alt = ground + 2;
      plane.onGround = true;
      plane.airborne = false;
    } else {
      plane.alt = ground + 2;
      if (plane.speed > 55) {
        plane.onGround = false;
        plane.airborne = true;
      }
    }
  } else if (plane.speed > 55 && plane.pitch > -0.05) {
    plane.onGround = false;
    plane.airborne = true;
  }
  if (plane.alt > MAX_ALT) {
    plane.alt = MAX_ALT;
    plane.pitch = Math.min(plane.pitch, 0);
  }
  return { stalled, ground };
}

export function softLanding(plane) {
  return plane.onGround && plane.vspeed > -9 && plane.gearDown;
}

export function hardLanding(plane) {
  return plane.onGround && (plane.vspeed <= -9 || !plane.gearDown);
}
