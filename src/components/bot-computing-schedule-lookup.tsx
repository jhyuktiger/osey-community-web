'use client';

import { useEffect, useState } from 'react';
import { lookupBotComputingSchedule, type BotComputingScheduleLookupResult } from '@/lib/bot-computing-schedule-lookup';
import { botComputingScheduleLookupLabels } from '@/i18n/bot-computing-schedule-lookup-labels';
import { botComputingScheduleLabels, formatBotScheduleDate } from '@/i18n/bot-computing-schedule-labels';
import type { SiteLocale } from '@/i18n/locales';
import styles from './bot-computing-schedule-lookup.module.css';

const resultStatuses = { matched: 'match', invalid: 'invalid', unpublished: 'outside' } as const;

export function BotComputingScheduleLookup({ locale, id }: { locale: SiteLocale; id: string }) {
  const [ready, setReady] = useState(false);
  const [subscriptionDate, setSubscriptionDate] = useState('');
  const [result, setResult] = useState<BotComputingScheduleLookupResult | null>(null);
  const labels = botComputingScheduleLookupLabels[locale];
  const scheduleLabels = botComputingScheduleLabels[locale];
  const fieldId = `${id}-lookup-date`;
  const resultId = `${id}-lookup-result`;
  const hintId = `${id}-lookup-hint`;

  useEffect(() => { setReady(true); }, []);
  if (!ready) return null;

  const date = (value: string) => <time dateTime={value}>{formatBotScheduleDate(value, locale)}</time>;

  return <form className={styles.lookup} data-bot-schedule-lookup noValidate aria-labelledby={`${id}-lookup-title`} onSubmit={event => {
    event.preventDefault();
    setResult(lookupBotComputingSchedule(subscriptionDate));
  }}>
    <h3 id={`${id}-lookup-title`}>{labels.title}</h3>
    <p id={hintId} className={styles.hint}>{labels.hint}</p>
    <label htmlFor={fieldId}>{labels.date}</label>
    <div className={styles.controls}>
      <input id={fieldId} type="date" required value={subscriptionDate} data-bot-lookup-date autoComplete="off"
        aria-invalid={result?.status === 'invalid' || undefined} aria-describedby={`${hintId} ${resultId}`}
        onChange={event => { setSubscriptionDate(event.target.value); setResult(null); }} />
      <button type="submit" className="button secondary">{labels.submit}</button>
    </div>
    <div id={resultId} className={styles.result} role="status" aria-live="polite" aria-atomic="true" data-bot-lookup-result data-status={result ? resultStatuses[result.status] : undefined}>
      {result?.status === 'matched' ? <>
        <p className={styles.resultTitle}>{labels.result}</p>
        <dl>
          <div><dt>{scheduleLabels.subscription}</dt><dd>{result.row.subscriptionStart
            ? <>{date(result.row.subscriptionStart)} – {date(result.row.subscriptionEnd)}</>
            : <>{scheduleLabels.throughPrefix}{date(result.row.subscriptionEnd)}{scheduleLabels.throughSuffix}</>}</dd></div>
          <div><dt>{scheduleLabels.distributed}</dt><dd>{date(result.row.distributedAt)}</dd></div>
          <div><dt>{scheduleLabels.rewards}</dt><dd>{date(result.row.rewardsFrom)}</dd></div>
        </dl>
      </> : result && <p>{result.status === 'invalid' ? labels.invalid : labels.unpublished}</p>}
    </div>
  </form>;
}
