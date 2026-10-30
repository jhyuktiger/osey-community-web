'use client';

import Image from 'next/image';
import { useState } from 'react';
import styles from './osey-feature-image.module.css';

export function OseyPortraitImage({ sizes = '(max-width: 760px) 100vw, 480px', variant = 'academy' }: { sizes?: string; variant?: 'academy' | 'bitcoin' }) {
  const portrait = variant === 'bitcoin' ? '/brand/osey-academy-bitcoin-v2.webp' : '/brand/osey-academy-guide-seal-v2.webp';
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
        onError={failed ? undefined : () => setFailedSource(portrait)}
      />
  );
}

export function OseyFeatureImage() {
  return <div className={`feature-image ${styles.frame}`}><OseyPortraitImage /></div>;
}
