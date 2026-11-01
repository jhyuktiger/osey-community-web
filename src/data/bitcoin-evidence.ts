import records from './bitcoin-study-evidence.json' with { type: 'json' };
import { bitcoinStudyGuides, bitcoinStudySource } from './bitcoin-study.ts';

type SectionReference = { sourceId: string; fragment?: string; locator: string };
type EvidenceRecord = { slug: string; checkedAt: string; sections: { section: number; references: SectionReference[]; note?: string }[] };
export const bitcoinEvidenceRecords = records as EvidenceRecord[];

export function bitcoinSectionEvidence(slug: string, section: number) {
  const guide = bitcoinStudyGuides.find(item => item.slug === slug);
  const record = bitcoinEvidenceRecords.find(item => item.slug === slug);
  const evidence = record?.sections.find(item => item.section === section);
  if (!guide || !record || !evidence) return null;
  const references = evidence.references.flatMap(reference => {
    const source = bitcoinStudySource(reference.sourceId);
    return source && guide.sourceIds.includes(source.id)
      ? [{ source, href: source.url + (reference.fragment ?? ''), locator: reference.locator }]
      : [];
  });
  return references.length ? { checkedAt: record.checkedAt, note: evidence.note, references } : null;
}
