'use client';

import Image from 'next/image';
import { useState } from 'react';
import { FileText } from 'lucide-react';

export function ResourcePreviewImage({ src, title, width, height }: {
  src: string;
  title: string;
  width: number;
  height: number;
}) {
  const [failed, setFailed] = useState(false);

  return <div className="source-preview-frame" data-orientation={width > height ? 'landscape' : 'portrait'} style={{ aspectRatio: `${width} / ${height}` }}>
    {failed ? <div className="source-preview-fallback" role="img" aria-label={`${title} 미리보기를 표시할 수 없습니다`}>
      <FileText size={23} aria-hidden="true" />
      <span>미리보기 없음</span>
    </div> : <Image src={src} alt={`${title} 원문 첫 페이지`} width={width} height={height} unoptimized loading="lazy" decoding="async" onError={() => setFailed(true)} />}
  </div>;
}
