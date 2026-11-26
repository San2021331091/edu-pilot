import { ActivityCandidate, rankActivities } from './decision-engine';

const candidate = (topicId: string, topicTitle: string, mastery: number, estimatedMinutes: number, prerequisiteIds: string[] = []): ActivityCandidate => ({
  topicId, topicTitle, threshold: 70, mastery, recentAccuracy: mastery, failedAnswers: 0, estimatedMinutes,
  activityType: 'LESSON', activityId: null, activityTitle: `${topicTitle} review`, prerequisiteIds, completedRecently: false,
});

describe('rankActivities', () => {
  it('prioritizes a weak prerequisite and defers advanced work behind it', () => {
    const result = rankActivities([
      candidate('a', 'Foundations', 35, 20),
      candidate('b', 'Review', 82, 10),
      candidate('c', 'Advanced topic', 48, 15, ['a']),
    ], 30);
    expect(result.recommended.map((item) => item.topicId)).toEqual(['a']);
    expect(result.deferred.find((item) => item.topicId === 'c')?.deferralReason).toContain('Foundations');
    expect(result.usedMinutes).toBe(20);
  });

  it('keeps a partial plan within budget and explains what did not fit', () => {
    const result = rankActivities([candidate('a', 'Algebra', 35, 20), candidate('b', 'Geometry', 45, 15)], 30);
    expect(result.recommended.reduce((total, item) => total + item.estimatedMinutes, 0)).toBeLessThanOrEqual(30);
    expect(result.deferred[0]?.deferralReason).toContain('does not fit');
  });

  it('holds recently completed activities back', () => {
    const item = { ...candidate('a', 'Algebra', 35, 20), completedRecently: true };
    const result = rankActivities([item], 30);
    expect(result.recommended).toHaveLength(0);
    expect(result.deferred[0]?.deferralReason).toContain('completed recently');
  });
});
