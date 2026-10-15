'use client';

import Image from 'next/image';
import { useState } from 'react';
import { brandShareImage } from '@/lib/site-metadata';

export function OseyBrandImage() {
  const [failed, setFailed] = useState(false);

  return <Image
    src={`${brandShareImage.url}${failed ? '?retry=1' : ''}`}
    alt="OSEY 최신 제공 브랜드 이미지"
    fill
    sizes="(max-width: 760px) 100vw, 510px"
    priority
    unoptimized
    onError={failed ? undefined : () => setFailed(true)}
  />;
}
