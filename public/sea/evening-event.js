const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const KOREA_OFFSET = 9 * HOUR;
const START = 19 * HOUR;
const DURATION = 6 * HOUR;

export const EVENING_LOOKOUT = Object.freeze({ x: -12, z: 2.55, radius: 2.35 });
function constellation(label, color, stars, lines) {
  return Object.freeze({ label, color, stars: Object.freeze(stars.map(point => Object.freeze(point))), lines: Object.freeze(lines.map(pair => Object.freeze(pair))) });
}
export const EVENING_VARIANTS = Object.freeze({
  cygnus: constellation('백조자리', '#65eeff',
    [[-.015,.079],[-.005,.031],[-.123,.015],[.141,.025],[.013,-.038],[.023,-.075]],
    [[0,1],[1,2],[1,3],[1,4],[4,5]]),
  lyra: constellation('거문고자리', '#85fbd2',
    [[-.112,.08],[-.048,.024],[.041,.039],[-.017,-.055],[.077,-.041]],
    [[0,1],[0,2],[1,2],[1,3],[2,4],[3,4]]),
  cassiopeia: constellation('카시오페이아자리', '#a1c2ff',
    [[-.153,.006],[-.09,.065],[-.026,-.015],[.052,.059],[.151,.007]],
    [[0,1],[1,2],[2,3],[3,4]]),
});
const variants = Object.keys(EVENING_VARIANTS);

function occurrence(day) {
  const startsAt = day * DAY - KOREA_OFFSET + START;
  return {
    date: new Date(day * DAY).toISOString().slice(0, 10),
    startsAt,
    endsAt: startsAt + DURATION,
    variant: variants[((day % variants.length) + variants.length) % variants.length],
  };
}

// KST is UTC+09:00. A window keeps its opening date past midnight.
export function eveningSchedule(now = Date.now()) {
  const shifted = now + KOREA_OFFSET;
  const day = Math.floor(shifted / DAY);
  const today = occurrence(day);
  const latest = shifted - day * DAY < START ? occurrence(day - 1) : today;
  return { now, active: now < latest.endsAt ? latest : null, next: now < today.startsAt ? today : occurrence(day + 1) };
}

export function isAtEveningLookout(point) {
  return Boolean(point && point.z >= 1.1 && Math.hypot(point.x - EVENING_LOOKOUT.x, point.z - EVENING_LOOKOUT.z) <= EVENING_LOOKOUT.radius);
}
