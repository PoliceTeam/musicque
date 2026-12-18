import React, { useState } from 'react';
import { message } from 'antd';
import { useAuth } from '../../contexts/AuthContext';
import { reactChristmasGift } from '../../services/api';
import { formatActivityTime } from '../../utils/activityFeed';
import { GIFT_REACTIONS, hasReacted, presentGift } from '../../utils/christmasGift';

/** Một lượt mở quà trong "Hoạt động trực tiếp": nhãn hên/xui + thả cảm xúc. */
const GiftFeedItem = ({ item, reactions = [], onReactions }) => {
  const { user, requireAuth } = useAuth();
  const [busy, setBusy] = useState(false);
  const gift = item.gift;
  const look = presentGift(gift.tier);
  const isMine = Boolean(user?._id) && String(user._id) === String(gift.userId);

  const react = async (emoji) => {
    if (busy || isMine || !gift.giftId) return;
    if (!requireAuth('Đăng nhập để thả cảm xúc cho lượt mở quà')) return;
    setBusy(true);
    try {
      const { data } = await reactChristmasGift(gift.giftId, emoji);
      onReactions?.(data.giftId, data.reactions);
    } catch (error) {
      message.error(error?.response?.data?.message || 'Không thả được cảm xúc');
    } finally {
      setBusy(false);
    }
  };

  const countOf = (emoji) => reactions.find((entry) => entry.emoji === emoji)?.count || 0;
  const namesOf = (emoji) => reactions.find((entry) => entry.emoji === emoji)?.names?.join(', ');

  return (
    <li className={`gift-feed gift-feed--${look.rarity}`}>
      <span className="gift-feed__emoji" aria-hidden="true">{look.emoji}</span>
      <div className="gift-feed__body">
        <div className="gift-feed__line">
          <b>{gift.displayName}</b> mở được <span className="gift-feed__prize">{look.label}</span>{' '}
          <em>+{gift.amount} PC</em>
        </div>
        <div className="gift-feed__tags">
          <span className={`gift-feed__luck gift-feed__luck--${look.rarity}`}>{look.luck}</span>
          {gift.noel && <span className="gift-feed__x2">x2 Noel</span>}
          <span className="gift-feed__time">{formatActivityTime(item.timestamp)}</span>
        </div>
        <div className="gift-feed__reacts" role="group" aria-label="Thả cảm xúc">
          {GIFT_REACTIONS.map(({ emoji, label }) => {
            const count = countOf(emoji);
            if (isMine && count === 0) return null;
            const active = hasReacted(reactions, emoji, user?._id);
            const names = namesOf(emoji);
            return (
              <button
                key={emoji}
                type="button"
                className={`gift-feed__react${active ? ' is-active' : ''}${count ? ' has-count' : ''}`}
                onClick={() => react(emoji)}
                disabled={busy || isMine}
                title={names ? `${label} · ${names}` : label}
                aria-pressed={active}
                aria-label={`${label}${count ? ` (${count})` : ''}`}
              >
                <span aria-hidden="true">{emoji}</span>
                {count > 0 && <b key={count}>{count}</b>}
              </button>
            );
          })}
        </div>
      </div>
    </li>
  );
};

export default GiftFeedItem;
