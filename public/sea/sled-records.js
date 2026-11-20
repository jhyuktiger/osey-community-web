import { SLED_COURSE, isNearSledStart } from './sled-course.js';
import { isStandable } from './harbor-layout.js';
import { SLED_COURSE_REVISION, SLED_RACE, sampleSledRace } from './sled-race.js';

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = value => typeof value === 'number' && Number.isFinite(value);
export function isSledChallengeToken(value) { return typeof value === 'string' && /^[a-f0-9]{32}$/.test(value); }

/** A record includes the other input path when contact affected a two-person race. */
export function readSledRecord(value) {
  if (!object(value) || value.courseRevision !== SLED_COURSE_REVISION ||
      !Number.isSafeInteger(value.recordedAt) || value.recordedAt < 0 ||
      !Number.isSafeInteger(value.timeMs) || value.timeMs <= 0 || value.timeMs > SLED_RACE.maxMs - SLED_RACE.goMs ||
      ![0, 1].includes(value.riderSlot)) return null;
  const source = value.race;
  if (!object(source) || source.courseRevision !== SLED_COURSE_REVISION || source.startedAt !== 0 ||
      !['solo', 'race'].includes(source.mode) || !Array.isArray(source.riders) ||
      source.riders.length !== (source.mode === 'solo' ? 1 : 2)) return null;
  const riders = [];
  for (const [index, rider] of source.riders.entries()) {
    if (!object(rider) || rider.slot !== index || rider.playerId !== `sled-record-${index}` ||
        !object(rider.from) || ![rider.from.x, rider.from.z, rider.from.rotation].every(finite) ||
        rider.from.rotation < 0 || rider.from.rotation >= Math.PI * 2 ||
        !isNearSledStart(rider.from) || !isStandable(rider.from.x, rider.from.z) ||
        !Array.isArray(rider.inputs) || rider.inputs.length > 160) return null;
    const inputs = [];
    let previousAt = -1, previousDirection = 0;
    for (const input of rider.inputs) {
      if (!object(input) || !Number.isSafeInteger(input.at) || input.at < SLED_RACE.goMs ||
          input.at >= SLED_RACE.maxMs || input.at % 75 !== 0 || input.at <= previousAt ||
          ![-1, 0, 1].includes(input.direction) || input.direction === previousDirection) return null;
      inputs.push({ at: input.at, direction: input.direction });
      previousAt = input.at; previousDirection = input.direction;
    }
    let start;
    if (rider.start !== undefined) {
      if (source.mode !== 'solo' || !object(rider.start) ||
          ![SLED_COURSE.start, ...SLED_RACE.starts].some(point => point.x === rider.start.x && point.z === rider.start.z)) return null;
      start = { x: rider.start.x, z: rider.start.z };
    }
    riders.push({ playerId: rider.playerId, slot: rider.slot, from: { x: rider.from.x, z: rider.from.z, rotation: rider.from.rotation }, inputs, ...(start ? { start } : {}) });
  }
  if (value.riderSlot >= riders.length) return null;
  const race = { startedAt: 0, courseRevision: SLED_COURSE_REVISION, mode: source.mode, riders };
  const samples = sampleSledRace(race, SLED_RACE.maxMs);
  if (samples.some(sample => !finite(sample.finishMs) || sample.finishMs <= SLED_RACE.goMs || sample.finishMs + SLED_RACE.afterFinishMs > SLED_RACE.maxMs)) return null;
  if (Math.round(samples[value.riderSlot].finishMs - SLED_RACE.goMs) !== value.timeMs) return null;
  return { courseRevision: SLED_COURSE_REVISION, recordedAt: value.recordedAt, timeMs: value.timeMs, riderSlot: value.riderSlot, race };
}

export function readSledChallenge(value) {
  if (!object(value) || !isSledChallengeToken(value.token) || !Number.isSafeInteger(value.expiresAt) || value.expiresAt <= 0) return null;
  const record = readSledRecord(value.record);
  return record ? { token: value.token, expiresAt: value.expiresAt, record, isOwner: value.isOwner === true } : null;
}

// A race packet is immutable on the client; avoid validating a bounded full
// replay on every animation frame, while keeping this helper safe at its edge.
const ghostRecords = new WeakMap();
export function sampleSledGhost(ghost, elapsedMs) {
  if (!object(ghost) || !isSledChallengeToken(ghost.token)) return null;
  if (!ghostRecords.has(ghost)) ghostRecords.set(ghost, readSledRecord(ghost.record));
  const record = ghostRecords.get(ghost);
  return record ? sampleSledRace(record.race, elapsedMs).find(sample => sample.slot === record.riderSlot) ?? null : null;
}
