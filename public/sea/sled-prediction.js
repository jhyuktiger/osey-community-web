import { SLED_RACE } from './sled-race.js';

const predictionLifetime = 800;
const pendingLimit = 32;
const commandLimit = 512;

/** Apply short-lived local steering while retaining the server's race history. */
export function createSledPrediction({ controlId, onRace, now = () => performance.now(), schedule = setTimeout, cancel = clearTimeout }) {
  let canonical = null, playerId = null, localStart = 0, sequence = 0;
  let pending = [], expiry = null;

  function clear() {
    if (expiry !== null) cancel(expiry);
    expiry = null;
    canonical = null;
    playerId = null;
    pending = [];
    sequence = 0;
  }

  function publish(reconcile = true) {
    if (expiry !== null) cancel(expiry);
    expiry = null;
    if (!canonical) return;
    const time = now();
    pending = pending.filter(command => time - command.sentAt < predictionLifetime);
    let displayRace = canonical;
    if (pending.length) {
      const riders = canonical.riders.map(rider => {
        if (rider.playerId !== playerId) return rider;
        const inputs = [...rider.inputs];
        for (const command of pending) {
          const at = Math.max(command.at, inputs.at(-1)?.at ?? SLED_RACE.goMs);
          if (inputs.at(-1)?.at === at) inputs.pop();
          if (command.direction !== (inputs.at(-1)?.direction ?? 0)) inputs.push({ at, direction: command.direction });
        }
        return { ...rider, inputs };
      });
      displayRace = { ...canonical, riders };
      expiry = schedule(publish, pending[0].sentAt + predictionLifetime - time);
    }
    onRace(displayRace, Math.max(0, time - localStart), pending.length > 0, reconcile);
  }

  function receive(race, elapsedMs, localPlayerId, ack) {
    if (canonical && race.startedAt < canonical.startedAt) return false;
    if (race.startedAt !== canonical?.startedAt || localPlayerId !== playerId) {
      clear();
      localStart = now() - Math.max(0, elapsedMs);
      playerId = localPlayerId;
    }
    canonical = race;
    if (ack?.controlId === controlId && Number.isInteger(ack.sequence) && ack.sequence <= sequence) {
      pending = pending.filter(command => command.sequence > ack.sequence);
    }
    publish();
    return true;
  }

  function steer(direction) {
    if (!canonical?.riders.some(rider => rider.playerId === playerId) || ![-1, 0, 1].includes(direction) || sequence >= commandLimit) return null;
    const sentAt = now(), elapsed = sentAt - localStart;
    if (elapsed >= SLED_RACE.maxMs) return null;
    const at = Math.max(SLED_RACE.goMs, Math.floor(elapsed / 25) * 25);
    sequence++;
    pending = [...pending.slice(1 - pendingLimit), { at, direction, sequence, sentAt }];
    publish(false);
    return { type: 'sled-steer', direction, controlId, sequence, startedAt: canonical.startedAt };
  }

  return { receive, steer, clear };
}
