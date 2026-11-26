export type ActivityCandidate = {
  topicId: string;
  topicTitle: string;
  threshold: number;
  mastery: number;
  recentAccuracy: number | null;
  failedAnswers: number;
  estimatedMinutes: number;
  activityType: string;
  activityId: string | null;
  activityTitle: string;
  prerequisiteIds: string[];
  prerequisiteEvidence?: Array<{ topicId: string; topicTitle: string; mastery: number; threshold: number }>;
  completedRecently: boolean;
};

export type RankedActivity = ActivityCandidate & { priorityScore: number; reason: string; evidence: Record<string, number | string | null> };

export function rankActivities(candidates: ActivityCandidate[], availableMinutes: number) {
  const byTopic = new Map(candidates.map((item) => [item.topicId, item]));
  const eligible: RankedActivity[] = [];
  const deferred: Array<RankedActivity & { deferralReason: string }> = [];
  for (const item of candidates) {
    if (item.mastery >= item.threshold) continue;
    if (item.completedRecently) {
      deferred.push({ ...rank(item), deferralReason: 'A similar activity was completed recently, so it is held back to avoid repetition.' });
      continue;
    }
    const blockedBy = item.prerequisiteIds.map((id) => {
      const evidence = item.prerequisiteEvidence?.find((prerequisite) => prerequisite.topicId === id);
      const candidate = byTopic.get(id);
      if (evidence && evidence.mastery < evidence.threshold) return { topicTitle: evidence.topicTitle };
      if (candidate && candidate.mastery < candidate.threshold) return { topicTitle: candidate.topicTitle };
      return undefined;
    }).find((prerequisite) => prerequisite !== undefined);
    if (blockedBy) {
      deferred.push({ ...rank(item), deferralReason: `Build confidence in ${blockedBy.topicTitle} first; it is a prerequisite and is currently below its mastery target.` });
      continue;
    }
    eligible.push(rank(item));
  }
  eligible.sort((a, b) => b.priorityScore - a.priorityScore || a.topicTitle.localeCompare(b.topicTitle));
  const recommended: RankedActivity[] = [];
  let remaining = Math.max(0, Math.floor(availableMinutes));
  for (const item of eligible) {
    if (item.estimatedMinutes <= remaining) {
      recommended.push(item);
      remaining -= item.estimatedMinutes;
    } else {
      deferred.push({ ...item, deferralReason: `This ${item.estimatedMinutes}-minute activity does not fit in the ${remaining} minutes left in today's study window.` });
    }
  }
  deferred.sort((a, b) => b.priorityScore - a.priorityScore || a.topicTitle.localeCompare(b.topicTitle));
  return { recommended, deferred, usedMinutes: Math.max(0, Math.floor(availableMinutes)) - remaining, remainingMinutes: remaining };
}

function rank(item: ActivityCandidate): RankedActivity {
  const deficit = Math.max(0, item.threshold - item.mastery);
  const accuracy = item.recentAccuracy ?? item.mastery;
  const priorityScore = Math.round((deficit * 0.6 + (100 - accuracy) * 0.25 + Math.min(item.failedAnswers, 10) * 1.5) * 100) / 100;
  const reason = `Mastery is ${Math.round(item.mastery)}% (target ${item.threshold}%). ${item.recentAccuracy === null ? 'No recent quiz accuracy is available yet.' : `Recent accuracy is ${Math.round(item.recentAccuracy)}%.`} ${item.failedAnswers ? `${item.failedAnswers} prior answers were incorrect.` : ''}`.trim();
  return {
    ...item,
    priorityScore,
    reason,
    evidence: { mastery: item.mastery, target: item.threshold, recentAccuracy: item.recentAccuracy, failedAnswers: item.failedAnswers },
  };
}
