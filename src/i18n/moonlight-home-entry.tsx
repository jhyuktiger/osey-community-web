import { ArrowRight } from 'lucide-react';
import Image from 'next/image';
import type { SiteLocale } from './locales';
import styles from './moonlight-home-entry.module.css';

const copy = {
  ko: ['달빛별모래', '친구와 밤바다를 걷고 종이배를 띄워요.', '해변에 들어가기'],
  en: ['Moonlight Beach', 'Walk the moonlit shore and launch paper boats with friends.', 'Enter the beach'],
  'zh-CN': ['月光星沙', '和朋友漫步月光下的海滩，放一艘纸船。', '进入海滩'],
  ja: ['月明かりの星砂', '友だちと夜の浜辺を歩き、紙の舟を浮かべよう。', '浜辺に行く'],
  es: ['Playa a la luz de la luna', 'Pasea por la orilla y echa barquitos de papel al agua con tus amigos.', 'Entrar a la playa'],
  id: ['Pantai Cahaya Bulan', 'Susuri pantai dan hanyutkan perahu kertas bersama teman.', 'Masuk ke pantai'],
  vi: ['Bãi biển Ánh Trăng', 'Dạo biển đêm và thả thuyền giấy cùng bạn bè.', 'Vào bãi biển'],
} satisfies Record<SiteLocale, readonly [string, string, string]>;

export function MoonlightHomeEntry({ locale }: { locale: SiteLocale }) {
  const [title, description, action] = copy[locale];

  return (
    <a className={styles.card} href="/sea" data-moonlight-entry="home">
      <Image
        className={styles.art}
        src="/sea/assets/brand/moonlight-shore.svg"
        alt=""
        width={640}
        height={560}
        unoptimized
      />
      <div className={styles.copy}>
        <strong>{title}</strong>
        <span className={styles.description}>{description}</span>
        <span className={styles.action}>{action}<ArrowRight size={16} aria-hidden="true" /></span>
      </div>
    </a>
  );
}
