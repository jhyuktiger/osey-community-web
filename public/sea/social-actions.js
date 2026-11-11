/** Public, finite choices shared by the beach UI and its room protocol. */
export const BADGES = Object.freeze([
  { id: 'moon', emoji: '🌙', label: '달' },
  { id: 'star', emoji: '⭐', label: '별' },
  { id: 'wave', emoji: '🌊', label: '파도' },
  { id: 'shell', emoji: '🐚', label: '조개' },
  { id: 'crab', emoji: '🦀', label: '게' },
  { id: 'sun', emoji: '☀️', label: '해' },
].map(value => Object.freeze(value)));

export const QUICK_PHRASES = Object.freeze([
  { id: 'hello', label: '안녕!' },
  { id: 'walk', label: '같이 걸을래?' },
  { id: 'seat', label: '여기 앉을까?' },
  { id: 'nice', label: '반가워!' },
  { id: 'thanks', label: '고마워!' },
  { id: 'stars', label: '같이 별 볼래?' },
].map(value => Object.freeze(value)));

export function badgeById(id) { return BADGES.find(value => value.id === id); }
export function phraseById(id) { return QUICK_PHRASES.find(value => value.id === id); }

/** Stable across visits and instances; this contains no guest identity itself. */
export function badgeForGuest(id) {
  let hash = 2166136261;
  for (const character of String(id)) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0;
  return BADGES[hash % BADGES.length];
}
