import { describe, it, expect } from 'vitest';
import {
  formatActivityItem,
  prependActivityItem,
  formatActivityTime,
  lookbackShareToEvent,
  mergeActivityItems,
  MAX_ACTIVITY_ITEMS,
} from './activityFeed';

describe('activityFeed utils', () => {
  it('formats song added activity', () => {
    const item = formatActivityItem({
      id: '1',
      type: 'song_added',
      timestamp: '2026-06-09T10:00:00.000Z',
      username: 'alice',
      displayName: 'Alice Nguyễn',
      songTitle: 'Test Song',
    });

    expect(item.text).toContain('Alice Nguyễn');
    expect(item.text).not.toContain('alice');
    expect(item.text).toContain('Test Song');
    expect(item.icon).toBe('🎵');
  });

  it('formats vote cast activity for upvote', () => {
    const item = formatActivityItem({
      id: '2',
      type: 'vote_cast',
      timestamp: '2026-06-09T10:00:00.000Z',
      username: 'Bob',
      voteType: 'up',
      voteAction: 'added',
      songTitle: 'Hit Song',
      voteScore: 3,
    });

    expect(item.text).toContain('upvote');
    expect(item.text).toContain('3 điểm');
  });

  it('formats PC auto-next activity', () => {
    const item = formatActivityItem({
      id: 'skip-1',
      type: 'song_skipped_by_pc',
      timestamp: '2026-06-09T10:00:00.000Z',
      songTitle: 'Bài cần next',
    });

    expect(item.icon).toBe('⏭️');
    expect(item.text).toContain('100 PCs');
    expect(item.text).toContain('Bài cần next');
  });

  it('prepends activity and keeps max length', () => {
    const existing = Array.from({ length: MAX_ACTIVITY_ITEMS }, (_, index) => ({
      id: `old-${index}`,
      text: `item-${index}`,
    }));

    const next = prependActivityItem(existing, {
      id: 'new',
      type: 'session_started',
      timestamp: '2026-06-09T10:00:00.000Z',
      username: 'Admin',
    });

    expect(next).toHaveLength(MAX_ACTIVITY_ITEMS);
    expect(next[0].text).toContain('mở phiên phát nhạc');
  });

  it('formats activity time safely', () => {
    expect(formatActivityTime('invalid')).toBe('');
    expect(formatActivityTime('2026-06-09T10:15:30.000Z')).toMatch(/\d{2}:\d{2}/);
  });

  it('gộp thẻ Lookback đã lưu theo thời gian, không trùng', () => {
    const live = [{ id: 'a', timestamp: '2026-12-22T05:00:00.000Z', text: 'live' }];
    const share = { id: 's1', year: 2026, displayName: 'An', text: 'là "Thần Bài" của năm', card: { key: 'me_archetype' }, createdAt: '2026-12-22T06:00:00.000Z' };
    const merged = mergeActivityItems(live, [lookbackShareToEvent(share), lookbackShareToEvent(share)]);
    expect(merged.map((item) => item.id)).toEqual(['lookback-s1', 'a']);
    expect(merged[0].text).toBe('An là "Thần Bài" của năm');
    expect(merged[0].share.card.key).toBe('me_archetype');
  });

  it('hiện ngày khi mục không thuộc hôm nay', () => {
    const now = new Date('2026-12-22T10:00:00');
    expect(formatActivityTime('2026-12-20T10:15:30', now)).toMatch(/20\/12/);
    expect(formatActivityTime('2026-12-22T09:15:30', now)).not.toMatch(/22\/12/);
  });
});
