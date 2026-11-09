import Link from '@/i18n/document-link';
import { ArrowUpRight } from 'lucide-react';
import { getRelatedFaqs } from '@/data/faq-catalog';
import styles from './related-faqs.module.css';

export function RelatedFaqs({ guideId, lessonId }: { guideId?: string; lessonId?: string }) {
  const questions = getRelatedFaqs({ guideId, lessonId });
  if (!questions.length) return null;
  return <section className={styles.related} aria-labelledby="related-faqs-title" data-related-faqs>
    <h2 id="related-faqs-title">함께 확인할 질문</h2>
    <ul>{questions.map(question => <li key={question.id}>
      <Link href={`/support#${question.id}`}><span>{question.q}</span><ArrowUpRight size={17} aria-hidden="true" /></Link>
    </li>)}</ul>
  </section>;
}
