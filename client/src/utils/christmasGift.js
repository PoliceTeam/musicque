// Trình bày hộp quà Giáng sinh — id hạng khớp GIFT_TIERS trong api/utils/christmasGift.js.
export const GIFT_PRESENTATION = {
  candy: { emoji: '🍬', label: 'Kẹo gậy', rarity: 'common', rarityLabel: 'Phổ thông', luck: 'Xui nhẹ 🥲', colors: ['#ffffff', '#e8443a', '#ffc9c4'] },
  cookie: { emoji: '🍪', label: 'Bánh gừng', rarity: 'common', rarityLabel: 'Phổ thông', luck: 'Tạm ổn', colors: ['#d9a066', '#ffffff', '#e8443a'] },
  sock: { emoji: '🧦', label: 'Tất len', rarity: 'rare', rarityLabel: 'Hiếm', luck: 'Khá hên', colors: ['#4caf50', '#ffffff', '#e8443a', '#9be29f'] },
  bell: { emoji: '🔔', label: 'Chuông vàng', rarity: 'epic', rarityLabel: 'Cực hiếm', luck: 'Hên dữ!', colors: ['#f5c13d', '#ffe08a', '#ffffff', '#e8443a'] },
  star: { emoji: '⭐', label: 'Ngôi sao đỉnh thông', rarity: 'legendary', rarityLabel: 'Huyền thoại', luck: 'JACKPOT ✨', colors: ['#ffd54a', '#ff6b6b', '#6bc6ff', '#9bff8a', '#d58bff', '#ffffff'] },
};

export const presentGift = (tier) => GIFT_PRESENTATION[tier] || GIFT_PRESENTATION.candy;

export const isBigWin = (tier) => ['epic', 'legendary'].includes(presentGift(tier).rarity);

// Khớp GIFT_REACTIONS phía server.
export const GIFT_REACTIONS = [
  { emoji: '🎉', label: 'Chúc mừng' },
  { emoji: '😱', label: 'Hên dữ vậy' },
  { emoji: '🤣', label: 'Xui ghê' },
  { emoji: '🫂', label: 'Thương ghê' },
];

/** Một mục `recent` của /api/christmas/state → activity_event giống socket (cùng id để không hiện trùng). */
export const recentGiftToEvent = (gift) => ({
  id: `gift-${gift.id}`,
  type: 'christmas_gift',
  timestamp: gift.openedAt,
  giftId: gift.id,
  userId: gift.userId,
  displayName: gift.displayName,
  tier: gift.tier,
  emoji: gift.emoji,
  label: gift.label,
  amount: gift.amount,
  noel: gift.noel,
});

export const reactionsByGift = (recent = []) =>
  Object.fromEntries(recent.map((gift) => [gift.id, gift.reactions || []]));

export const hasReacted = (reactions = [], emoji, userId) =>
  Boolean(userId) && reactions.some((item) => item.emoji === emoji && item.userIds?.includes(String(userId)));
