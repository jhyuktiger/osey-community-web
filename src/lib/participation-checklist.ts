import guides from '../data/guides.json' with { type: 'json' };
import { participationChecklist } from '../data/participation-checklist.ts';

const guideById = new Map(guides.map(guide => [guide.id, guide]));

function publishedChecklistLink(itemId: string, guideId: string) {
  const link = participationChecklist.find(item => item.id === itemId)?.links.find(link => link.guideId === guideId);
  const guide = guideById.get(guideId);
  return link && guide && Number.isSafeInteger(link.section) && link.section > 0 && guide.sections[link.section - 1]
    ? link
    : null;
}

function isReachableChecklistGuide(itemId: string, guideId: string): boolean {
  if (!guideById.has(guideId)) return false;
  const item = participationChecklist.find(item => item.id === itemId);
  const visited = new Set<string>();
  for (const link of item?.links ?? []) {
    let guide = publishedChecklistLink(itemId, link.guideId) ? guideById.get(link.guideId) : undefined;
    while (guide && !visited.has(guide.id)) {
      if (guide.id === guideId) return true;
      visited.add(guide.id);
      guide = guideById.get(guide.related);
    }
  }
  return false;
}

export function checklistGuideHref(itemId: string, guideId: string): string {
  const link = publishedChecklistLink(itemId, guideId);
  return link ? `/guides/${link.guideId}?checklist=${itemId}#section-${link.section}` : '/start#participation-checklist';
}

/** Compare the complete literal query so encoded, duplicate and competing origins cannot acquire a checklist return. */
export function getChecklistReturnTarget(guideId: string, search: string): { id: string; href: string } | null {
  const item = participationChecklist.find(item => search === `?checklist=${item.id}` || search === `checklist=${item.id}`);
  return item && isReachableChecklistGuide(item.id, guideId)
    ? { id: item.id, href: `/start#checklist-${item.id}` }
    : null;
}

/** Carry the fixed checklist row only over the current guide's published related edge. */
export function checklistRelatedHref(id: string, currentId: string, search: string): string | null {
  const origin = getChecklistReturnTarget(currentId, search);
  return origin && guideById.has(id) && guideById.get(currentId)?.related === id
    ? `/guides/${id}?checklist=${origin.id}`
    : null;
}
