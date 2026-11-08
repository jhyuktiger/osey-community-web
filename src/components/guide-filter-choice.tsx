'use client';

import styles from './guide-filter-choice.module.css';

type GuideFilterChoiceProps = {
  name: 'stage' | 'topic';
  label: string;
  options: Record<string, string>;
  value: string;
  ready: boolean;
  onChange: (value: string) => void;
};

export function GuideFilterChoice({ name, label, options, value, ready, onChange }: GuideFilterChoiceProps) {
  const labelId = `guide-${name}-label`;
  return <fieldset className={styles.choice} data-guide-filter-choice={name}>
    <legend id={labelId}>{label}</legend>
    <select id={`guide-${name}`} className={styles.compact} data-guide-filter-select aria-labelledby={labelId} value={value} disabled={!ready} onChange={event => onChange(event.target.value)}>
      {Object.entries(options).map(([key, option]) => <option key={key} value={key}>{option}</option>)}
    </select>
    <div className={`library-options ${styles.desktop}`}>
      {Object.entries(options).map(([key, option]) => <button type="button" key={key} aria-pressed={value === key} disabled={!ready} onClick={() => onChange(key)}>{option}</button>)}
    </div>
  </fieldset>;
}
