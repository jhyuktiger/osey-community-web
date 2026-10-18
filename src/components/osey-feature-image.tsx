'use client';

import Image from 'next/image';
import { useState } from 'react';
import styles from './osey-feature-image.module.css';

export function OseyPortraitImage({ sizes = '(max-width: 760px) 100vw, 480px' }: { sizes?: string }) {
  const [failed, setFailed] = useState(false);

  return (
      <Image
        src={failed ? '/brand/osey-brand.webp' : '/brand/osey-academy-guide-gesture-v1.webp'}
        alt={failed ? '따뜻한 아이보리 바탕의 OSEY 브랜드 이미지' : '한 손을 펼쳐 학습을 안내하는 오세이'}
        className={styles.portrait}
        fill
        sizes={sizes}
        preload
        onError={failed ? undefined : () => setFailed(true)}
      />
  );
}

export function OseyFeatureImage() {
  return <div className={`feature-image ${styles.frame}`}><OseyPortraitImage /></div>;
}
