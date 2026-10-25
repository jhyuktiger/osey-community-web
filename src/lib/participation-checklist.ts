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

export function checklistGuideHref(itemId: string, guideId: string): string {
  const link = publishedChecklistLink(itemId, guideId);
  return link ? `/guides/${link.guideId}?checklist=${itemId}#section-${link.section}` : '/start#participation-checklist';
}

/** Compare the complete literal query so encoded, duplicate and competing origins cannot acquire a checklist return. */
export function getChecklistReturnTarget(guideId: string, search: string): { id: string; href: string } | null {
  const item = participationChecklist.find(item => search === `?checklist=${item.id}` || search === `checklist=${item.id}`);
  return item && publishedChecklistLink(item.id, guideId)
    ? { id: item.id, href: `/start#checklist-${item.id}` }
    : null;
}
