'use client';

import Image from 'next/image';
import { useState } from 'react';

export function OseyBrandImage() {
  const [failed, setFailed] = useState(false);

  return <Image
    src={failed ? '/brand/osey-brand.png' : '/brand/osey-brand.webp'}
    alt="OSEY 최신 제공 브랜드 이미지"
    fill
    sizes="(max-width: 760px) 100vw, 510px"
    priority
    unoptimized
    onError={failed ? undefined : () => setFailed(true)}
  />;
}
