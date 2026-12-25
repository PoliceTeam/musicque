import { describe, expect, it } from 'vitest';
import { GIFT_PRESENTATION, hasReacted, isBigWin, presentGift, reactionsByGift, recentGiftToEvent } from './christmasGift';

describe('christmasGift utils', () => {
  it('hạng Giáng sinh giữ nguyên, hạng lạ rơi về kẹo', () => {
    expect(presentGift('star').rarity).toBe('legendary');
    expect(presentGift('nope').label).toBe('Kẹo gậy');
    expect(isBigWin('bell')).toBe(true);
    expect(isBigWin('sock')).toBe(false);
    expect(presentGift('candy')).toMatchObject({ rarityLabel: 'Phổ thông', luck: 'Xui nhẹ 🥲', colors: ['#ffffff', '#e8443a', '#ffc9c4'] });
  });

  it('ba mùa, mỗi mùa 5 hạng cùng thang độ hiếm và nhãn hên xui', () => {
    const byEvent = (event) => Object.values(GIFT_PRESENTATION).filter((look) => look.event === event);
    const scale = (event) => byEvent(event).map((look) => [look.rarity, look.rarityLabel, look.luck]);
    expect(scale('christmas').map(([rarity]) => rarity)).toEqual(['common', 'common', 'rare', 'epic', 'legendary']);
    expect(scale('newyear')).toEqual(scale('christmas'));
    expect(scale('tet')).toEqual(scale('christmas'));
    expect(isBigWin('lixi')).toBe(true);
    expect(isBigWin('seed')).toBe(false);
  });

  it('đổi recent thành activity event cùng id với socket', () => {
    const event = recentGiftToEvent({ id: 'g1', userId: 'u1', displayName: 'An', event: 'christmas', tier: 'bell', amount: 50, openedAt: 't' });
    expect(event).toMatchObject({ id: 'gift-g1', type: 'christmas_gift', giftId: 'g1', timestamp: 't', event: 'christmas', tier: 'bell' });
    expect(reactionsByGift([{ id: 'g1', reactions: [{ emoji: '🎉' }] }])).toEqual({ g1: [{ emoji: '🎉' }] });
  });

  it('nhận ra cảm xúc của chính mình', () => {
    const reactions = [{ emoji: '🎉', count: 1, userIds: ['u1'] }];
    expect(hasReacted(reactions, '🎉', 'u1')).toBe(true);
    expect(hasReacted(reactions, '🤣', 'u1')).toBe(false);
    expect(hasReacted(reactions, '🎉', null)).toBe(false);
  });
});
