import { describe, expect, it } from 'vitest';
import { hasReacted, isBigWin, presentGift, reactionsByGift, recentGiftToEvent } from './christmasGift';

describe('christmasGift utils', () => {
  it('đủ 5 hạng, hạng lạ rơi về kẹo', () => {
    expect(presentGift('star').rarity).toBe('legendary');
    expect(presentGift('nope').label).toBe('Kẹo gậy');
    expect(isBigWin('bell')).toBe(true);
    expect(isBigWin('sock')).toBe(false);
  });

  it('đổi recent thành activity event cùng id với socket', () => {
    const event = recentGiftToEvent({ id: 'g1', userId: 'u1', displayName: 'An', tier: 'bell', amount: 50, openedAt: 't' });
    expect(event).toMatchObject({ id: 'gift-g1', type: 'christmas_gift', giftId: 'g1', timestamp: 't', tier: 'bell' });
    expect(reactionsByGift([{ id: 'g1', reactions: [{ emoji: '🎉' }] }])).toEqual({ g1: [{ emoji: '🎉' }] });
  });

  it('nhận ra cảm xúc của chính mình', () => {
    const reactions = [{ emoji: '🎉', count: 1, userIds: ['u1'] }];
    expect(hasReacted(reactions, '🎉', 'u1')).toBe(true);
    expect(hasReacted(reactions, '🤣', 'u1')).toBe(false);
    expect(hasReacted(reactions, '🎉', null)).toBe(false);
  });
});
