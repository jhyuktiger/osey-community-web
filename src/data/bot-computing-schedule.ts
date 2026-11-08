// The supplied notice lists six cycles. A null start includes all earlier
// subscriptions; dates are calendar dates, with no inferred cutoff or timezone.
export const botComputingSchedule = {
  noticeId: 'ODYSSEY[2026]005',
  title: 'ODYSSEY 노드 청약 시 제공되는 BOT 컴퓨팅 파워 지급 일정 안내',
  issuer: 'ODYSSEY 글로벌 운영부',
  publishedAt: '2026-11-08',
  sourceHref: '/sources/odyssey-notice-005-bot-computing-schedule-2026-11-08.jpg',
  rows: [
    { subscriptionStart: null, subscriptionEnd: '2026-11-15', distributedAt: '2026-11-16', rewardsFrom: '2026-11-17' },
    { subscriptionStart: '2026-11-16', subscriptionEnd: '2026-11-20', distributedAt: '2026-11-21', rewardsFrom: '2026-11-22' },
    { subscriptionStart: '2026-11-21', subscriptionEnd: '2026-11-25', distributedAt: '2026-11-26', rewardsFrom: '2026-11-27' },
    { subscriptionStart: '2026-11-26', subscriptionEnd: '2026-11-30', distributedAt: '2026-12-01', rewardsFrom: '2026-12-02' },
    { subscriptionStart: '2026-12-01', subscriptionEnd: '2026-12-05', distributedAt: '2026-12-06', rewardsFrom: '2026-12-07' },
    { subscriptionStart: '2026-12-06', subscriptionEnd: '2026-12-10', distributedAt: '2026-12-11', rewardsFrom: '2026-12-12' },
  ],
} as const;

export const botComputingScheduleGuideIds = ['node-basics', 'node-purchase', 'computing-power', 'node-conditions', 'rewards-and-withdrawals'] as const;
