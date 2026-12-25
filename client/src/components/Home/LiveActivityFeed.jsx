import React, { lazy, Suspense, useCallback, useContext, useEffect, useState } from 'react';
import { PlaylistContext } from '../../contexts/PlaylistContext';
import { ThemeContext } from '../../contexts/ThemeContext';
import useActivityFeed from '../../hooks/useActivityFeed';
import { getChristmasState } from '../../services/api';
import { reactionsByGift, recentGiftToEvent } from '../../utils/christmasGift';
import { cleanTitle } from '../../utils/youtubeLink';
import Glyph from '../Brand/Glyph';
import PoliteMark from '../Brand/PoliteMark';
import GiftFeedItem from '../Season/GiftFeedItem';
import { feedTime } from '../Social/feedTime';
import '../../styles/social.css';

const LookbackStory = lazy(() => import('../Lookback/LookbackStory'));

// formatActivityItem chỉ trả emoji, không trả loại sự kiện; lớp hiển thị đổi emoji đó sang bộ biểu tượng của app.
const LOOKS = {
  '🎵': ['music', 'go'],
  '▶️': ['play', 'go'],
  '🎉': ['voice', 'go'],
  '🛑': ['pause', 'stop'],
  '⏭️': ['next', 'stop'],
  '👍': ['up', 'people'],
  '👎': ['down', ''],
  '↩️': ['close', ''],
  '🚀': ['boost', 'coin'],
  '🎰': ['lottery', 'coin'],
  '🎁': ['quote', 'people'],
};

/** Tên bài (phần trong ngoặc kép) là thứ người ta tìm khi lướt, nên in đậm thay cho dấu ngoặc. */
const ActivityText = ({ text }) => {
  const match = text.match(/^(.*?)"(.+)"(.*)$/s);
  return (
    <p className="feed-item__text" title={text}>
      {match ? <>{match[1]}<b>{cleanTitle(match[2])}</b>{match[3]}</> : text}
    </p>
  );
};

/** embedded: nằm trong một ngăn đã có tiêu đề (SocialPanel) nên bỏ khung và tiêu đề riêng. */
const LiveActivityFeed = ({ className = '', embedded = false }) => {
  const { socket, currentSession } = useContext(PlaylistContext);
  const { items, clearItems, seedItems } = useActivityFeed(socket);
  const season = useContext(ThemeContext)?.season;
  const [openShare, setOpenShare] = useState(null);
  const [giftReactions, setGiftReactions] = useState({});

  const updateReactions = useCallback((giftId, reactions) => {
    setGiftReactions((prev) => ({ ...prev, [giftId]: reactions }));
  }, []);

  // Mùa quà (Giáng sinh → Tết): nạp sẵn các lượt mở quà gần đây để người vào sau vẫn thấy và thả cảm xúc được.
  useEffect(() => {
    if (!season) return undefined;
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

  return (
    <section
      className={`feed${embedded ? '' : ' mq-card'} ${className}`.trim()}
      aria-label="Hoạt động"
      data-testid="live-activity-feed"
    >
      {!embedded && (
        <div className="mq-head">
          <h2 className="mq-head__title">Hoạt động</h2>
        </div>
      )}

      <div className="feed__scroll">
        {items.length === 0 ? (
          <div className="mq-empty">
            <PoliteMark size={40} />
            <strong>Chưa có gì mới</strong>
            <span>
              {currentSession
                ? 'Thêm một bài hoặc vote cho bài bạn thích, mọi người sẽ thấy ngay ở đây.'
                : 'Khi phiên phát nhạc bắt đầu, bài mới, vote và bid sẽ hiện ở đây.'}
            </span>
          </div>
        ) : (
          <>
            <ul className="feed__list">
              {items.map((item) => {
                if (item.kind === 'christmas_gift') {
                  return (
                    <GiftFeedItem
                      key={item.id}
                      item={item}
                      reactions={giftReactions[item.gift.giftId]}
                      onReactions={updateReactions}
                    />
                  );
                }
                const [glyph, tone] = LOOKS[item.icon] || ['activity', ''];
                return (
                  <li key={item.id} className="feed-item">
                    <span className={`feed-item__icon${tone ? ` feed-item__icon--${tone}` : ''}`}>
                      <Glyph name={glyph} size={15} />
                    </span>
                    <div className="feed-item__body">
                      <ActivityText text={item.text} />
                      {item.share && (
                        <button type="button" className="feed-item__open" onClick={() => setOpenShare(item.share)}>
                          Xem thẻ Lookback {item.share.year}
                        </button>
                      )}
                    </div>
                    <span className="feed-item__time">{feedTime(item.timestamp)}</span>
                  </li>
                );
              })}
            </ul>
            <button type="button" className="mq-btn mq-btn--quiet mq-btn--sm feed__clear" onClick={clearItems}>
              Dọn danh sách
            </button>
          </>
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
