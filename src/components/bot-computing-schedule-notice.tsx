import Link from '@/i18n/document-link';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { botComputingSchedule as schedule } from '@/data/bot-computing-schedule';
import { botComputingScheduleLabels, formatBotScheduleDate } from '@/i18n/bot-computing-schedule-labels';
import { botProvidedNoticeLabels } from '@/i18n/bot-provided-notice-labels';
import { localePath, type SiteLocale } from '@/i18n/locales';
import { MediaLanguageLabel } from '@/i18n/media-language';
import { BotComputingScheduleLookup } from './bot-computing-schedule-lookup';
import styles from './bot-computing-schedule-notice.module.css';

type Props = {
  locale: SiteLocale; id?: string; compact?: boolean; foldSchedule?: boolean;
  title?: string; className?: string; showPreview?: boolean;
};

export function BotComputingScheduleSource({ locale, id }: { locale: SiteLocale; id: string }) {
  const labels = botComputingScheduleLabels[locale];
  const provided = botProvidedNoticeLabels[locale];
  const metaId = `${id}-source-meta`;
  const first = schedule.rows[0];
  const sourceDate = (value: string) => <time dateTime={value}>{value.replaceAll('-', '.')}</time>;
  return <div className={styles.source}>
    <details className={styles.providedNotice} data-bot-provided-notice data-bot-source-kind={schedule.firstBatchSource.kind}>
      <summary>{provided.summary} · {sourceDate(schedule.firstBatchPublishedAt)}</summary>
      <p data-bot-provided-provenance>{provided.provenance} {provided.unavailable}</p>
      <dl className={styles.providedFacts}>
        <div data-bot-provided-fact="subscription"><dt>{labels.subscription}</dt><dd>{sourceDate(first.subscriptionEnd)} · {provided.eligibility}</dd></div>
        <div data-bot-provided-fact="distribution"><dt>{labels.distributed}</dt><dd>{sourceDate(first.distributedAt)} · {provided.distribution}</dd></div>
        <div data-bot-provided-fact="rewards"><dt>{labels.rewards}</dt><dd>{sourceDate(first.rewardsFrom)} · {provided.rewards}</dd></div>
        <div data-bot-provided-fact="account"><dt>{provided.accountTitle}</dt><dd>{provided.account}</dd></div>
      </dl>
      <p data-bot-account-unverified>{provided.unverified}</p>
    </details>
    <a href={schedule.sourceHref} target="_blank" rel="noopener noreferrer" data-bot-schedule-source aria-describedby={metaId}>{schedule.noticeId} · {labels.source}<ArrowUpRight size={16} aria-hidden="true" /></a>
    <p id={metaId}><time dateTime={schedule.publishedAt}>{schedule.publishedAt.replaceAll('-', '.')}</time> · <MediaLanguageLabel locale={locale} sourceLanguage="ko" /> · {labels.sourceFormat} · {labels.newTab}</p>
  </div>;
}

export function BotComputingScheduleNotice({ locale, id = 'bot-computing-schedule', compact = false, foldSchedule = false, title, className = '', showPreview = true }: Props) {
  const labels = botComputingScheduleLabels[locale];
  const first = schedule.rows[0];
  const boundaryNoteId = `${id}-first-period-note`;
  const date = (value: string) => <time dateTime={value}>{formatBotScheduleDate(value, locale)}</time>;
  const period = (start: string | null, end: string) => start
    ? <>{date(start)}<span className={styles.range}> – </span>{date(end)}</>
    : <>{labels.throughPrefix}{date(end)}{labels.throughSuffix}</>;
  const source = <BotComputingScheduleSource locale={locale} id={id} />;
  const fullSchedule = <>
    <table className={styles.table} role="table" aria-describedby={boundaryNoteId} data-bot-schedule-table>
      <caption>{labels.caption}</caption>
      <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col" id={`${id}-subscription`}>{labels.subscription}</th><th role="columnheader" scope="col" id={`${id}-distribution`}>{labels.distributed}</th><th role="columnheader" scope="col" id={`${id}-rewards`}>{labels.rewards}</th></tr></thead>
      <tbody role="rowgroup">{schedule.rows.map((row, index) => <tr role="row" key={row.subscriptionEnd} data-subscription-start={row.subscriptionStart || undefined} data-subscription-end={row.subscriptionEnd} data-distributed-at={row.distributedAt} data-rewards-from={row.rewardsFrom}>
        <th role="rowheader" scope="row" id={`${id}-period-${index}`} headers={`${id}-subscription`}><span className={styles.mobileLabel} aria-hidden="true">{labels.subscription}</span>{period(row.subscriptionStart, row.subscriptionEnd)}</th>
        <td role="cell" headers={`${id}-distribution ${id}-period-${index}`} data-bot-distribution><span className={styles.mobileLabel} aria-hidden="true">{labels.distributed}</span>{date(row.distributedAt)}</td>
        <td role="cell" headers={`${id}-rewards ${id}-period-${index}`} data-bot-rewards><span className={styles.mobileLabel} aria-hidden="true">{labels.rewards}</span>{date(row.rewardsFrom)}</td>
      </tr>)}</tbody>
    </table>
    <p className={styles.note}>{labels.futureCycles}</p>
    <p className={styles.note}>{labels.qualification}</p>
    {source}
  </>;

  return <section id={id} className={`${styles.notice}${compact ? ` ${styles.compact}` : ''} ${className}`} tabIndex={-1} aria-labelledby={`${id}-title`} lang={locale} data-bot-computing-schedule data-bot-schedule-compact={compact || undefined}>
    <p className={styles.publication} data-bot-first-batch>{labels.firstBatchIssuer} · <time dateTime={schedule.firstBatchPublishedAt}>{schedule.firstBatchPublishedAt.replaceAll('-', '.')}</time></p>
    <h2 id={`${id}-title`}>{title || labels.title}</h2>
    {showPreview && <dl className={styles.preview} data-bot-schedule-preview>
      <div><dt>{labels.subscription}</dt><dd>{period(first.subscriptionStart, first.subscriptionEnd)}</dd></div>
      <div><dt>{labels.distributed}</dt><dd>{date(first.distributedAt)}</dd></div>
      <div><dt>{labels.rewards}</dt><dd>{date(first.rewardsFrom)}</dd></div>
    </dl>}
    {(!compact || showPreview) && <p className={styles.note} id={boundaryNoteId}>{labels.firstPeriodNote(formatBotScheduleDate(first.subscriptionEnd, locale))}</p>}
    <p className={styles.note} data-bot-account-check>{labels.accountCheck}</p>
    {!compact && <BotComputingScheduleLookup locale={locale} id={id} />}
    {compact ? <>
      <Link className={styles.scheduleLink} href={`${localePath('/nodes', locale)}#bot-computing-schedule`} data-bot-schedule-link>{labels.fullSchedule}<ArrowUpRight size={16} aria-hidden="true" /></Link>
      {source}
    </> : foldSchedule ? <details className={styles.disclosure} data-bot-schedule-disclosure>
      <summary><span>{labels.fullSchedule}</span><ChevronDown size={17} aria-hidden="true" /></summary>
      {fullSchedule}
    </details> : fullSchedule}
  </section>;
}
