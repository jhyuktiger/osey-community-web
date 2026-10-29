import { NodePolicyComparison } from '@/i18n/node-policy-comparison';

export function NodePolicyNotice({ foldSource = false }: { foldSource?: boolean }) {
  return <NodePolicyComparison locale="ko" id="node-policy" foldSource={foldSource} />;
}
