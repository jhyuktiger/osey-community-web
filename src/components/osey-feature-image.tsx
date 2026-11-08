'use client';

import Image from 'next/image';
import { useState } from 'react';
import type { HomePortraitMotion } from './home-portrait-motion';
import styles from './osey-feature-image.module.css';

export function OseyPortraitImage({ sizes = '(max-width: 760px) 100vw, 480px', variant = 'academy', onFailure }: { sizes?: string; variant?: 'academy' | 'bitcoin' | 'home'; onFailure?: () => void }) {
  const portrait = variant === 'home' ? '/brand/osey-home-academy-v3.webp'
    : variant === 'bitcoin' ? '/brand/osey-academy-bitcoin-v2.webp' : '/brand/osey-academy-guide-seal-v2.webp';
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const failed = failedSource === portrait;

  return (
      <Image
        src={failed ? '/brand/osey-brand.webp' : portrait}
        alt={failed ? '따뜻한 아이보리 바탕의 OSEY 브랜드 이미지' : '한 손을 펼쳐 학습을 안내하는 오세이'}
        className={styles.portrait}
        fill
        sizes={sizes}
        preload
        onError={failed ? undefined : () => { setFailedSource(portrait); onFailure?.(); }}
      />
  );
}

export function OseyFeatureImage({ motion }: { motion?: HomePortraitMotion }) {
  return <div className={`feature-image ${styles.frame}`} ref={motion?.frameRef} data-home-portrait-frame>
    <OseyPortraitImage variant="home" onFailure={motion?.fail} />
    {motion?.canLoad && <video ref={motion.videoRef} id={motion.videoId}
      className={styles.motion} data-ready={motion.ready} data-home-portrait-video
      src="/brand/osey-home-academy-v3-loop.mp4" aria-hidden="true" tabIndex={-1}
      muted playsInline loop preload="none" disablePictureInPicture
      onPlaying={motion.onPlaying} onEmptied={motion.onEmptied} onError={motion.fail} />}
  </div>;
}
