export const MAX_ACTIVITY_ITEMS = 50;

const GIFT_VERBS = {
  christmas: 'mở hộp quà Giáng sinh',
  newyear: 'mở quà năm mới',
  tet: 'bóc lì xì',
};

export const formatActivityItem = (event) => {
  if (!event?.type) {
    return null;
  }

  const actorName = event.displayName;

  switch (event.type) {
    case 'song_added':
      return {
        id: event.id,
        timestamp: event.timestamp,
        icon: '🎵',
        text: `${actorName} đã thêm "${event.songTitle}"`,
        tone: 'success',
      };
    case 'vote_cast': {
      const voteLabel = event.voteType === 'up' ? 'upvote' : 'downvote';
      if (event.voteAction === 'removed') {
        return {
          id: event.id,
          timestamp: event.timestamp,
          icon: '↩️',
          text: `${actorName} đã bỏ ${voteLabel} "${event.songTitle}"`,
          tone: 'default',
        };
      }
      return {
        id: event.id,
        timestamp: event.timestamp,
        icon: event.voteType === 'up' ? '👍' : '👎',
        text: `${actorName} ${event.voteAction === 'changed' ? 'đổi sang' : 'đã'} ${voteLabel} "${event.songTitle}" (${event.rankScore ?? event.voteScore ?? 0} điểm)`,
        tone: event.voteType === 'up' ? 'success' : 'warning',
      };
    }
    case 'song_boosted':
      return {
        id: event.id,
        timestamp: event.timestamp,
        icon: '🚀',
        text: `${actorName} đã bid ${event.amount} PC cho "${event.songTitle}" (${event.rankScore ?? 0} điểm)`,
        tone: 'success',
      };
    case 'song_skipped_by_pc':
      return {
        id: event.id,
        timestamp: event.timestamp,
        icon: '⏭️',
        text: `Cộng đồng đã dùng 100 PCs để next "${event.songTitle}"`,
        tone: 'warning',
      };
    case 'now_playing':
      return {
        id: event.id,
        timestamp: event.timestamp,
        icon: '▶️',
        text: `Đang phát: "${event.songTitle}"${actorName ? ` — ${actorName}` : ''}`,
        tone: 'processing',
      };
    case 'session_started':
      return {
        id: event.id,
        timestamp: event.timestamp,
        icon: '🎉',
        text: `${actorName} đã mở phiên phát nhạc`,
        tone: 'success',
      };
    case 'session_ended':
      return {
        id: event.id,
        timestamp: event.timestamp,
        icon: '🛑',
        text: `${actorName} đã kết thúc phiên phát nhạc`,
        tone: 'default',
      };
    case 'lottery_win':
      return {
        id: event.id,
        timestamp: event.timestamp,
        icon: '🎰',
        text: `${actorName} ${event.message || 'trúng lê đồ'}`,
        tone: 'success',
      };
    case 'christmas_gift':
      return {
        id: event.id,
        timestamp: event.timestamp,
        icon: event.emoji || '🎁',
        text: `${actorName} ${GIFT_VERBS[event.event] || GIFT_VERBS.christmas}: ${event.label || 'quà'} +${event.amount} PC`,
        tone: 'success',
        kind: 'christmas_gift',
        gift: {
          giftId: event.giftId,
          userId: event.userId,
          displayName: actorName,
          event: event.event || 'christmas',
          tier: event.tier,
          emoji: event.emoji,
          label: event.label,
          amount: event.amount,
          noel: Boolean(event.noel),
        },
      };
    case 'lookback_shared':
      if (!event.share?.text) return null;
      return {
        id: event.id,
        timestamp: event.timestamp,
        icon: '🎁',
        text: `${actorName} ${event.share.text}`,
        tone: 'processing',
        share: event.share,
      };
    default:
      return null;
  }
};

// Bài chia sẻ Lookback đã lưu trong DB → cùng định dạng sự kiện socket.
export const lookbackShareToEvent = (share) => ({
  type: 'lookback_shared',
  id: `lookback-${share.id}`,
  timestamp: share.createdAt,
  displayName: share.displayName,
  share,
});

export const prependActivityItem = (items, event, maxItems = MAX_ACTIVITY_ITEMS) => {
  const formatted = formatActivityItem(event);
  if (!formatted) {
    return items;
  }

  const next = [formatted, ...items.filter((item) => item.id !== formatted.id)];
  return next.slice(0, maxItems);
};

export const formatActivityTime = (timestamp, now = new Date()) => {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';

  const sameDay = date.toDateString() === now.toDateString();
  const time = new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: sameDay ? '2-digit' : undefined,
  }).format(date);
  if (sameDay) return time;
  const pad = (value) => String(value).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)} ${time}`;
};

/** Gộp các event nạp sẵn (vd. lượt mở quà gần đây) vào feed: bỏ trùng id, mới nhất lên đầu. */
export const mergeActivityItems = (items, events, maxItems = MAX_ACTIVITY_ITEMS) => {
  const byId = new Map(items.map((item) => [item.id, item]));
  for (const event of events) {
    const formatted = formatActivityItem(event);
    if (formatted && !byId.has(formatted.id)) byId.set(formatted.id, formatted);
  }
  return [...byId.values()]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, maxItems);
};
