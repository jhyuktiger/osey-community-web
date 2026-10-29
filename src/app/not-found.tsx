import { ButtonLink, PageIntro } from '@/components/ui';
export default function NotFound() { return <div className="container" data-not-found-page><PageIntro eyebrow="404 / PAGE NOT FOUND" title="이 페이지를 찾을 수 없어요" description="주소를 확인하거나 홈에서 필요한 안내를 찾아보세요." /><ButtonLink href="/">홈으로 돌아가기</ButtonLink></div>; }
