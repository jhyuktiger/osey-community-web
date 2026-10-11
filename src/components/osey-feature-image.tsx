'use client';

import Image from 'next/image';
import { useState } from 'react';
import styles from './osey-feature-image.module.css';

export function OseyFeatureImage() {
  const [failed, setFailed] = useState(false);

  return (
    <div className={`feature-image ${styles.frame}`}>
      <Image
        src={failed ? '/brand/osey-brand.webp' : '/brand/osey-white-shirt-front.webp'}
        alt={failed ? '따뜻한 아이보리 바탕의 OSEY 브랜드 이미지' : '흰 셔츠를 입은 안내 캐릭터 오세이'}
        className={failed ? undefined : styles.portrait}
        fill
        sizes="(max-width: 760px) 100vw, 480px"
        priority
        onError={failed ? undefined : () => setFailed(true)}
      />
    </div>
  );
}
