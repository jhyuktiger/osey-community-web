import type { SiteLocale } from './locales';

export const homePortraitMotionLabels: Record<SiteLocale, { pause: string; play: string }> = {
  ko: { pause: '오세이 사진 움직임 일시 정지', play: '오세이 사진 움직임 재생' },
  en: { pause: 'Pause OSEY portrait animation', play: 'Play OSEY portrait animation' },
  'zh-CN': { pause: '暂停 OSEY 人像动画', play: '播放 OSEY 人像动画' },
  ja: { pause: 'OSEYのポートレートの動きを一時停止', play: 'OSEYのポートレートの動きを再生' },
  es: { pause: 'Pausar la animación del retrato de OSEY', play: 'Reproducir la animación del retrato de OSEY' },
  id: { pause: 'Jeda animasi potret OSEY', play: 'Putar animasi potret OSEY' },
  vi: { pause: 'Tạm dừng chuyển động của ảnh OSEY', play: 'Phát chuyển động của ảnh OSEY' },
};
