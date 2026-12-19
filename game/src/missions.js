import { RINGS, STRIPS, stripById, onStrip, stripAlignment, terrainHeight } from './terrain.js';
import { softLanding, hardLanding } from './plane.js';

export const MISSION_NAMES = ['Ring Run', 'Parcel Delivery', 'Storm Rescue'];

export function createMissions() {
  return {
    index: 0,
    ringsHit: 0,
    rings: RINGS.map((r) => ({ ...r, hit: false })),
    timer: 150,
    parcels: 0,
    delivered: { alder: false, brine: false },
    leg: 'toAlder',
    keeper: false,
    landedTimer: 0,
    score: 0,
    softScore: 0,
    message: '',
    messageTimer: 0,
  };
}

export function missionObjective(m) {
  if (m.index === 0) return `Ring Run: fly through ${5 - m.ringsHit} more rings`;
  if (m.index === 1) {
    if (m.leg === 'toAlder') return 'Parcel 1: land on Alder strip, gear down';
    if (m.leg === 'toBrine') return 'Parcel 2: land on Brine strip, gear down';
    return 'Parcel Delivery: take off and head on';
  }
  if (!m.keeper) return 'Storm Rescue: land at the Lighthouse strip, crosswind';
  return 'Storm Rescue: carry the keeper home to Home strip';
}

export function missionTarget(m) {
  if (m.index === 0) {
    const next = m.rings.find((r) => !r.hit);
    return next ? { x: next.x, z: next.z, alt: next.alt, kind: 'ring' } : null;
  }
  if (m.index === 1) {
    if (m.leg === 'toAlder') return { ...stripById('alder'), kind: 'strip' };
    if (m.leg === 'toBrine') return { ...stripById('brine'), kind: 'strip' };
  }
  if (m.index === 2) {
    if (!m.keeper) return { ...stripById('light'), kind: 'strip' };
    return { ...stripById('home'), kind: 'strip' };
  }
  return null;
}

export function setMessage(m, text, seconds) {
  m.message = text;
  m.messageTimer = seconds;
}

export function stepMissions(m, plane, dt) {
  if (m.messageTimer > 0) m.messageTimer -= dt;
  if (m.index === 0) {
    m.timer -= dt;
    for (const ring of m.rings) {
      if (ring.hit) continue;
      const d = Math.hypot(plane.x - ring.x, plane.z - ring.z, plane.alt - ring.alt);
      if (d < 62) {
        ring.hit = true;
        m.ringsHit += 1;
        m.timer += 15;
        m.score += 100;
        setMessage(m, `Ring ${m.ringsHit} of 5 — +15 seconds`, 2.5);
        return { event: 'ring' };
      }
    }
    if (m.ringsHit >= 5) return { event: 'missionDone' };
    if (m.timer <= 0) return { event: 'timeout' };
    return { event: null };
  }

  if (m.index === 1) {
    const targetId = m.leg === 'toAlder' ? 'alder' : 'brine';
    const strip = stripById(targetId);
    if (plane.onGround && onStrip(plane.x, plane.z, strip)) {
      if (hardLanding(plane)) return { event: 'crash', cause: 'hard landing' };
      m.landedTimer += dt;
      if (m.landedTimer > 1.2 && !m.delivered[targetId]) {
        m.delivered[targetId] = true;
        m.parcels += 1;
        m.score += 150;
        const soft = Math.max(0, Math.round(100 + plane.impactVspeed * 6));
        m.softScore += soft;
        setMessage(m, `Parcel delivered on ${strip.island} — soft landing ${soft}`, 3);
        m.leg = targetId === 'alder' ? 'toBrine' : 'done';
        m.landedTimer = 0;
        if (m.leg === 'done') return { event: 'missionDone' };
        return { event: 'parcel' };
      }
    } else {
      m.landedTimer = 0;
    }
    return { event: null };
  }

  if (m.index === 2) {
    const strip = stripById(m.keeper ? 'home' : 'light');
    if (plane.onGround && onStrip(plane.x, plane.z, strip)) {
      if (hardLanding(plane)) return { event: 'crash', cause: 'hard landing' };
      m.landedTimer += dt;
      if (m.landedTimer > 1.6) {
        if (!m.keeper) {
          m.keeper = true;
          m.score += 200;
          setMessage(m, 'Keeper aboard — fly them home before fuel runs out', 3.5);
          m.landedTimer = 0;
          return { event: 'pickup' };
        }
        m.score += 250;
        return { event: 'missionDone' };
      }
    } else {
      m.landedTimer = 0;
    }
    return { event: null };
  }
  return { event: null };
}

export function landingCrash(plane) {
  if (!plane.justLanded) return null;
  if (plane.impactVspeed <= -9 || !plane.gearDown) return 'hard landing';
  for (const strip of STRIPS) {
    if (onStrip(plane.x, plane.z, strip)) return null;
  }
  const ground = terrainHeight(plane.x, plane.z);
  return ground <= 0.5 ? 'ditched in the sea' : 'hit the ridge';
}

export function landingQuality(plane, strip) {
  const align = stripAlignment(plane.x, plane.z, plane.heading, strip);
  return { aligned: align < 0.35, vspeed: plane.vspeed, gear: plane.gearDown };
}

export function advanceMission(m) {
  m.index += 1;
  m.timer = 150;
  m.landedTimer = 0;
  m.message = '';
  m.messageTimer = 0;
  if (m.index === 1) {
    m.leg = 'toAlder';
  }
  if (m.index === 2) {
    m.keeper = false;
  }
}
