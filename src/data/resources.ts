import previews from './resource-previews.json';
import type { MediaLanguage } from '@/i18n/media-language';

const labels: Record<string, { title: string; sourceLabel: string; originalLanguage: MediaLanguage }> = {
  'odyssey-v5': {
    title: 'ODYSSEY 사업 발표자료 V5',
    sourceLabel: '제공된 ODYSSEY 발표자료',
    originalLanguage: 'ko-en',
  },
  'account-guide': {
    title: '계정 등록·활성화 가이드',
    sourceLabel: '제공된 ODYSSEY 계정 안내',
    originalLanguage: 'ko',
  },
};

export const sourceResources = previews.map(resource => ({
  ...resource,
  ...labels[resource.id],
  type: 'PDF',
  status: '제공된 원문',
}));
