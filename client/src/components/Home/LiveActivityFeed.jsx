import React, { lazy, Suspense, useCallback, useContext, useEffect, useState } from 'react';
import { ClearOutlined } from '@ant-design/icons';
import { PlaylistContext } from '../../contexts/PlaylistContext';
import { ThemeContext } from '../../contexts/ThemeContext';
import useActivityFeed from '../../hooks/useActivityFeed';
import { formatActivityTime } from '../../utils/activityFeed';
import { getChristmasState } from '../../services/api';
import { reactionsByGift, recentGiftToEvent } from '../../utils/christmasGift';
import GiftFeedItem from '../Season/GiftFeedItem';
import '../Lookback/lookback.css';

const LookbackStory = lazy(() => import('../Lookback/LookbackStory'));

const toneColorMap = {
  success: 'var(--sp-green)',
  warning: '#f59b23',
  processing: '#0d73ec',
  default: 'var(--sp-text)',
};

const LiveActivityFeed = ({ className = '' }) => {
  const { socket, currentSession } = useContext(PlaylistContext);
  const { items, clearItems, seedItems } = useActivityFeed(socket);
  const season = useContext(ThemeContext)?.season;
  const [openShare, setOpenShare] = useState(null);
  const [giftReactions, setGiftReactions] = useState({});

  const updateReactions = useCallback((giftId, reactions) => {
    setGiftReactions((prev) => ({ ...prev, [giftId]: reactions }));
  }, []);

  // Mùa Giáng sinh: nạp sẵn các lượt mở quà gần đây để người vào sau vẫn thấy và thả cảm xúc được.
  useEffect(() => {
    if (season !== 'christmas') return undefined;
    let cancelled = false;
    getChristmasState()
      .then(({ data }) => {
        if (cancelled || !data?.recent?.length) return;
        setGiftReactions((prev) => ({ ...reactionsByGift(data.recent), ...prev }));
        seedItems(data.recent.map(recentGiftToEvent));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [season, seedItems]);

  useEffect(() => {
    if (!socket) return undefined;
    const onReactions = ({ giftId, reactions }) => updateReactions(giftId, reactions);
    socket.on('christmas_gift_reactions', onReactions);
    return () => socket.off('christmas_gift_reactions', onReactions);
  }, [socket, updateReactions]);

  const emptyMessage = !currentSession
    ? 'Chờ phiên phát nhạc để xem hoạt động'
    : 'Chưa có hoạt động nào';

  return (
    <section
      className={`sp-panel sp-panel--grow ${className}`.trim()}
      data-testid="live-activity-feed"
    >
      <div className="sp-panel__head">
        <h2 className="sp-panel__title">
          <span aria-hidden="true">⚡</span>
          Hoạt động trực tiếp
        </h2>
        {items.length > 0 && (
          <button
            type="button"
            className="sp-btn sp-btn--ghost sp-btn--icon"
            onClick={clearItems}
            aria-label="Clear activity feed"
          >
            <ClearOutlined />
          </button>
        )}
      </div>

      <div className="sp-panel__body">
        {items.length === 0 ? (
          <div className="sp-empty">
            <span className="sp-empty__icon" aria-hidden="true">
              📡
            </span>
            <span>{emptyMessage}</span>
          </div>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {items.map((item) => item.kind === 'christmas_gift' ? (
              <GiftFeedItem
                key={item.id}
                item={item}
                reactions={giftReactions[item.gift.giftId]}
                onReactions={updateReactions}
              />
            ) : (
              <li
                key={item.id}
                style={{
                  display: 'flex',
                  gap: 10,
                  padding: '9px 10px',
                  borderRadius: 'var(--sp-radius)',
                }}
              >
                <span style={{ fontSize: 16, lineHeight: '20px' }} aria-hidden="true">
                  {item.icon}
                </span>
                <span style={{ minWidth: 0 }}>
                  <span
                    style={{
                      display: 'block',
                      fontSize: 13,
                      color: toneColorMap[item.tone] || toneColorMap.default,
                    }}
                  >
                    {item.text}
                  </span>
                  {item.share && (
                    <button
                      type="button"
                      className="lb-feed-chip"
                      onClick={() => setOpenShare(item.share)}
                    >
                      ✨ Xem thẻ Lookback {item.share.year}
                    </button>
                  )}
                  <span style={{ display: 'block', fontSize: 11 }} className="sp-muted">
                    {formatActivityTime(item.timestamp)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {openShare && (
        <Suspense fallback={null}>
          <LookbackStory
            mode="shared"
            year={openShare.year}
            cards={[openShare.card]}
            owner={openShare}
            onClose={() => setOpenShare(null)}
          />
        </Suspense>
      )}
    </section>
  );
};

export default LiveActivityFeed;
