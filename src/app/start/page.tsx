import type { Metadata } from 'next';
import { indexingMetadata } from '@/lib/indexing-policy';
import Link from '@/i18n/document-link';
import { ArrowRight, ArrowUpRight, CircleHelp } from 'lucide-react';
import { PageIntro, ExternalResource } from '@/components/ui';
import { participationChecklist } from '@/data/participation-checklist';
import { checklistGuideHref } from '@/lib/participation-checklist';
import { participation, guides } from '@/data/content';
import { lessons } from '@/data/academy';
import { TopicLearningGuide } from '@/i18n/topic-learning-guide';
import styles from './checklist.module.css';
import { StartHashFocus } from './start-hash-focus';
import { SiteHelpVideo } from '@/components/site-help-video';
import { ParticipationQuestionsCopy } from '@/components/participation-questions-copy';
import { ParticipationConditionEvidence } from '@/components/participation-condition-evidence';
export const metadata: Metadata = { ...indexingMetadata('/start'), title: '처음 시작하는 이용자 가이드' };
export default function Start(){
  const lessonTitles = lessons.map(({ id, title }) => ({ id, title }));
  const guideTitles = guides.map(({ id, title }) => ({ id, title }));
  const introduction = [
    { title: 'ODYSSEY의 사업 방향', text: 'ODYSSEY는 AI 서비스와 교육·커뮤니티를 연결하려는 프로젝트입니다.' },
    { title: 'OneAI의 역할', text: '글쓰기·번역·이미지 제작에 맞는 AI 도구를 한곳에서 쓸 수 있도록 구상한 서비스입니다. 현재 제공 범위는 공식 안내에서 확인하세요.' },
    { title: '참여 전 확인할 조건', text: '가입 준비와 참여금액, 구독·유지·출금 조건을 확인하세요. 실제 가입은 별도 공식 사이트에서 진행합니다.' },
  ];
  const steps=[
    {title:'먼저 프로젝트를 이해해요',text:'ODYSSEY·OSEY의 역할과 BOT Chain·CaryPact의 관계를 읽어보세요.',href:'/about',label:'프로젝트 소개'},
    {title:'오세이와 핵심 내용을 배워요',text:'입문 3편을 먼저 읽고, 더 궁금하면 전체 8편과 관련 가이드를 살펴보세요.',href:'/academy/01?learning=overview#lesson-summary',label:'입문 3편 읽기'},
    {title:'가입 전에 준비할 항목을 확인해요',text:'운영자가 확인한 접속 주소와 가입 방식, 지원 지갑·네트워크·추천인 조건을 각각 확인하세요.',href:'/guides/wallet-check',label:'지갑·접속 주소 확인'},
    {title:'노드와 스테이킹 조건을 살펴봐요',text:'참여금액, 교육·유지 조건, 기간·출금·수수료를 이해한 뒤 판단하세요.',href:'/nodes',label:'노드 유형 비교'},
    {title:'공식 사이트와 문의 방법을 확인해요',text:'ODYSSEY 공식 사이트에서 현재 가입 방식과 적용 조건을 확인하세요. 이 사이트의 안내·콘텐츠는 사이트 운영 이메일로 문의할 수 있습니다.',href:'/support#inquiry',label:'이메일 문의 안내'},
  ];
  return <div className="container">
    <StartHashFocus />
    <div className={styles.intro}><PageIntro eyebrow="GETTING STARTED" title="처음 알아보기 3편" description="프로젝트·OneAI·참여 조건을 세 편으로 먼저 살펴보세요." /></div>
    <SiteHelpVideo kind="entry" locale="ko" />
    <section className={styles.orientation} aria-labelledby="start-overview-title" data-beginner-intro>
      <Link href="/academy/01?learning=overview#lesson-summary" className={`button ${styles.begin}`} data-beginner-start>입문 3편 시작하기<ArrowRight size={18} aria-hidden="true" /></Link>
      <h2 id="start-overview-title" tabIndex={-1}>먼저 이 세 가지를 알아보세요</h2>
      <ol className={styles.takeaways}>{introduction.map(item => <li key={item.title}>
        <h3>{item.title}</h3>
        <p>{item.text}</p>
      </li>)}</ol>
    </section>
    <div id="learning-interests" tabIndex={-1} className={styles.checklist}><TopicLearningGuide locale="ko" lessons={lessonTitles} guides={guideTitles} disclosureLabel="궁금한 주제로 바로 찾기" /></div>
    <details className={styles.sequence}>
      <summary>전체 시작 순서 보기</summary>
      <ol className="start-steps">{steps.map((step,i)=><li key={step.title}><span className="start-number">0{i+1}</span><div><h2>{step.title}</h2><p>{step.text}</p>{i===3&&<Link className="text-link" href="/staking">스테이킹 조건도 읽기<ArrowUpRight size={17} aria-hidden="true" /></Link>}</div><Link className="text-link" href={step.href}>{step.label}<ArrowUpRight size={18} aria-hidden="true" /></Link></li>)}</ol>
    </details>
    <section className="section split"><div><p className="eyebrow">BEFORE YOU CONTINUE</p><h2 id="participation-checklist" tabIndex={-1} className={styles.checklist}>참여 전 확인 목록</h2>
      <p className={styles.checklistIntro}>이 목록은 참여 전에 확인할 질문입니다. 현재 적용되는 조건은 본사의 답변이나 공식 공지로 확인해야 합니다.</p>
      <ParticipationQuestionsCopy value={participationChecklist.map(item => item.title).join('\n')} />
      <ul className={styles.items} data-participation-checklist>{participationChecklist.map(item => <li key={item.id} id={`checklist-${item.id}`} tabIndex={-1} data-checklist-item={item.id}>
        <CircleHelp size={17} aria-hidden="true" /><div><p id={`checklist-title-${item.id}`} className={styles.itemTitle}>{item.title}</p><div className={styles.itemAnswer} data-checklist-answer={item.id} data-checklist-current-check={item.id}><strong>공식 확인 필요:</strong> {item.answer}</div><div className={styles.itemLinks}>{item.links.map(link => <Link key={link.guideId} href={checklistGuideHref(item.id, link.guideId)} data-checklist-guide-action={item.id}>{link.label}<ArrowRight size={15} aria-hidden="true" /></Link>)}</div><details className={styles.itemDetail} data-checklist-detail={item.id}><summary aria-describedby={`checklist-title-${item.id}`}>자료와 세부 조건 보기</summary><ParticipationConditionEvidence locale="ko" item={item} /></details></div>
      </li>)}</ul>
    </div><div><ExternalResource href={participation.officialSiteUrl} className="button secondary">ODYSSEY 공식 사이트 열기</ExternalResource><p className="small-note">연결된 주소는 공식 홈페이지입니다. 현재 가입·결제·출금 창구로 확인된 링크는 아니므로, 실제 참여 주소와 적용 조건은 해당 프로젝트의 공식 안내에서 확인하세요.</p><p className="small-note">시드 문구·개인키를 타인에게 전달하지 마세요.</p></div></section>
  </div>;
}
