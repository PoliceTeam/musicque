// Năm bậc hiếm dùng chung cho cả ba mùa quà.
const COMMON = { rarity: 'common', rarityLabel: 'Phổ thông', luck: 'Xui nhẹ 🥲' };
const COMMON_PLUS = { rarity: 'common', rarityLabel: 'Phổ thông', luck: 'Tạm ổn' };
const RARE = { rarity: 'rare', rarityLabel: 'Hiếm', luck: 'Khá hên' };
const EPIC = { rarity: 'epic', rarityLabel: 'Cực hiếm', luck: 'Hên dữ!' };
const LEGENDARY = { rarity: 'legendary', rarityLabel: 'Huyền thoại', luck: 'JACKPOT ✨' };

// Trình bày hộp quà — id hạng khớp GIFT_TIERS / NEWYEAR_TIERS / TET_TIERS trong api/utils/christmasGift.js.
export const GIFT_PRESENTATION = {
  candy: { event: 'christmas', emoji: '🍬', label: 'Kẹo gậy', ...COMMON, colors: ['#ffffff', '#e8443a', '#ffc9c4'] },
  cookie: { event: 'christmas', emoji: '🍪', label: 'Bánh gừng', ...COMMON_PLUS, colors: ['#d9a066', '#ffffff', '#e8443a'] },
  sock: { event: 'christmas', emoji: '🧦', label: 'Tất len', ...RARE, colors: ['#4caf50', '#ffffff', '#e8443a', '#9be29f'] },
  bell: { event: 'christmas', emoji: '🔔', label: 'Chuông vàng', ...EPIC, colors: ['#f5c13d', '#ffe08a', '#ffffff', '#e8443a'] },
  star: { event: 'christmas', emoji: '⭐', label: 'Ngôi sao đỉnh thông', ...LEGENDARY, colors: ['#ffd54a', '#ff6b6b', '#6bc6ff', '#9bff8a', '#d58bff', '#ffffff'] },

  sparkler: { event: 'newyear', emoji: '🎇', label: 'Pháo bông que', ...COMMON, colors: ['#ffd978', '#ffffff', '#8fb8e6'] },
  cake: { event: 'newyear', emoji: '🍰', label: 'Bánh kem', ...COMMON_PLUS, colors: ['#ffc4d3', '#ffffff', '#f2778f'] },
  balloon: { event: 'newyear', emoji: '🎈', label: 'Bóng bay', ...RARE, colors: ['#4c9bff', '#ff6b6b', '#ffffff', '#ffd54a'] },
  cheers: { event: 'newyear', emoji: '🥂', label: 'Ly chúc mừng', ...EPIC, colors: ['#f5c13d', '#ffe9b0', '#ffffff', '#6bc6ff'] },
  firework: { event: 'newyear', emoji: '🎆', label: 'Pháo hoa giao thừa', ...LEGENDARY, colors: ['#ffd54a', '#4c9bff', '#ff5d8f', '#9bff8a', '#d58bff', '#ffffff'] },

  seed: { event: 'tet', emoji: '🌻', label: 'Hạt dưa', ...COMMON, colors: ['#e8443a', '#ffd54a', '#a8553a'] },
  melon: { event: 'tet', emoji: '🍉', label: 'Dưa hấu đỏ', ...COMMON_PLUS, colors: ['#ff5a4f', '#3fa34d', '#ffffff'] },
  cracker: { event: 'tet', emoji: '🧨', label: 'Tràng pháo đỏ', ...RARE, colors: ['#e8443a', '#ff8a5c', '#ffd54a', '#ffffff'] },
  mai: { event: 'tet', emoji: '🌼', label: 'Cành mai vàng', ...EPIC, colors: ['#ffd54a', '#f2b705', '#fff3c4', '#7cc36a'] },
  lixi: { event: 'tet', emoji: '🧧', label: 'Lì xì đại cát', ...LEGENDARY, colors: ['#ffd54a', '#e8443a', '#ff9fb8', '#ffe58a', '#ff6b3d', '#ffffff'] },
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
  event: gift.event,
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
