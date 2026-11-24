const fallback = () => ({ left: -.9, right: .9, bottom: -.74, top: .74 });

/** Largest clear HUD rectangle. Called on layout changes, never in the render loop. */
export function chooseParkViewport({ width, height, obstacles = [], gutter = 12 } = {}) {
  if (![width, height].every(Number.isFinite) || width <= 0 || height <= 0) return fallback();
  const inset = Math.min(Number.isFinite(gutter) ? Math.max(0, gutter) : 12, width / 10, height / 10);
  const edge = { left: inset, right: width - inset, top: inset, bottom: height - inset };
  const blocks = (Array.isArray(obstacles) ? obstacles : []).filter(rect => rect
    && ['left', 'right', 'top', 'bottom'].every(key => Number.isFinite(rect[key]))
    && rect.right > rect.left && rect.bottom > rect.top).map(rect => ({
      left: Math.max(edge.left, rect.left - 6), right: Math.min(edge.right, rect.right + 6),
      top: Math.max(edge.top, rect.top - 6), bottom: Math.min(edge.bottom, rect.bottom + 6),
    })).filter(rect => rect.left < rect.right && rect.top < rect.bottom);
  const rows = [...new Set([edge.top, edge.bottom, ...blocks.flatMap(rect => [rect.top, rect.bottom])])].sort((a, b) => a - b);
  let best = null, area = 0;
  for (let topIndex = 0; topIndex < rows.length - 1; topIndex++) {
    for (let bottomIndex = topIndex + 1; bottomIndex < rows.length; bottomIndex++) {
      const top = rows[topIndex], bottom = rows[bottomIndex];
      const occupied = blocks.filter(rect => rect.top < bottom && rect.bottom > top).sort((a, b) => a.left - b.left);
      let left = edge.left;
      const consider = right => {
        const available = (right - left) * (bottom - top);
        if (available > area) { area = available; best = { left, right, top, bottom }; }
      };
      for (const block of occupied) { consider(block.left); left = Math.max(left, block.right); }
      consider(edge.right);
    }
  }
  if (!best) return fallback();
  return { left: best.left / width * 2 - 1, right: best.right / width * 2 - 1,
    bottom: 1 - best.bottom / height * 2, top: 1 - best.top / height * 2 };
}
