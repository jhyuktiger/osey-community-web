'use client';

import Link from '@/i18n/document-link';
import { ArrowUpRight } from 'lucide-react';
import { requestFaqBrowseAll } from '@/i18n/faq-browse-intent';
import { inquirySearchHref } from '@/lib/inquiry-context';
import { activateInquiryReference } from '@/i18n/inquiry-draft-memory';
import styles from './search-empty-actions.module.css';

export function SearchEmptyActions({ query, onNavigate }: { query: string; onNavigate?: (destination: 'faq' | 'inquiry') => void }) {
  const inquiryHref = inquirySearchHref(query);
  const faqHref = '/support?faq_view=all#faq';
  return <div className={styles.actions} data-search-empty-actions>
    <Link href={faqHref} className="text-link" onNavigate={() => { requestFaqBrowseAll(faqHref); onNavigate?.('faq'); }}>도움말 보기<ArrowUpRight size={16} aria-hidden="true" /></Link>
    <Link href={inquiryHref} className="text-link" onNavigate={() => { activateInquiryReference(document.documentElement.lang, new URL(inquiryHref, window.location.href).search); onNavigate?.('inquiry'); }}>문의 작성<ArrowUpRight size={16} aria-hidden="true" /></Link>
  </div>;
}
