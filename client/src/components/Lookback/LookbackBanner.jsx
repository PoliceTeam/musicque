import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { message } from 'antd';
import { useAuth } from '../../contexts/AuthContext';
import { getLookbackMine, getLookbackSystem, shareLookbackCard, unshareLookbackCard } from '../../services/api';
import { isLookbackSeason, lookbackYearOf, STORY_BUBBLES } from '../../utils/lookback';
import Glyph from '../Brand/Glyph';
import YearMark from './YearMark';
import './lookback.css';

const LookbackStory = lazy(() => import('./LookbackStory'));

// Hình và màu của từng story, dùng bộ biểu tượng của app thay cho emoji trong STORY_BUBBLES.
const BUBBLE_LOOKS = {
  intro: { glyph: 'play', tone: 'blue' },
  top_songs: { glyph: 'music', tone: 'green' },
  heatmap: { glyph: 'clock', tone: 'red' },
  dedication: { glyph: 'quote', tone: 'blue' },
  economy: { glyph: 'boost', tone: 'yellow' },
  hall_of_fame: { glyph: 'trophy', tone: 'green' },
  outro: { glyph: 'users', tone: 'red' },
};

/** Thẻ "Lookback" thấp trong EventsRow: năm, hai nút, và hàng story khi thẻ đủ rộng. */
const LookbackBanner = () => {
  const { user, requireAuth } = useAuth();
  const [system, setSystem] = useState(null);
  const [story, setStory] = useState(null); // { mode, cards, startIndex, sharedKeys }
  const [loadingMine, setLoadingMine] = useState(false);
  const [seen, setSeen] = useState(() => localStorage.getItem('musicque_lookback_seen') === String(lookbackYearOf()));
  const visible = isLookbackSeason();

  useEffect(() => {
    if (!visible) return undefined;
    let cancelled = false;
    getLookbackSystem()
      .then((response) => !cancelled && setSystem(response.data))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [visible]);

  const year = system?.year || lookbackYearOf();

  const openSystem = (startIndex = 0) => {
    if (!system?.cards?.length) return;
    setStory({ mode: 'system', cards: system.cards, startIndex });
    localStorage.setItem('musicque_lookback_seen', String(year));
    setSeen(true);
  };

  const openMine = useCallback(async () => {
    // Khách: đóng story trước, nếu không story che mất form đăng nhập.
    if (!user) setStory(null);
    if (!requireAuth(`Đăng nhập để xem Lookback ${year} của bạn`)) return;
    setLoadingMine(true);
    try {
      const { data } = await getLookbackMine();
      setStory({ mode: 'personal', cards: data.cards, startIndex: 0, sharedKeys: data.sharedKeys || [] });
    } catch (error) {
      message.error(error.response?.data?.message || 'Chưa tải được Lookback của bạn');
    } finally {
      setLoadingMine(false);
    }
  }, [requireAuth, user, year]);

  const share = useCallback(async (cardKey) => {
    try {
      await shareLookbackCard(cardKey);
      message.success('Đã chia sẻ, cả phòng thấy ở tab Hoạt động');
      return true;
    } catch (error) {
      if (error.response?.status === 409) return true;
      message.error(error.response?.data?.message || 'Chia sẻ thất bại');
      return false;
    }
  }, []);

  const unshare = useCallback(async (cardKey) => {
    try {
      await unshareLookbackCard(cardKey);
      message.success('Đã gỡ khỏi tab Hoạt động');
      return true;
    } catch (error) {
      if (error.response?.status === 404) return true;
      message.error(error.response?.data?.message || 'Chưa gỡ được bài chia sẻ');
      return false;
    }
  }, []);

  const closeStory = useCallback(() => setStory(null), []);

  if (!visible) return null;

  return (
    <section className={`lb-banner${seen ? ' is-seen' : ''}`} aria-label={`Lookback ${year}`}>
      <div className="lb-banner__in">
        <h2 className="lb-banner__title" aria-label={`Lookback ${year}`}>
          <YearMark year={year} />
          <span>Nhìn lại một năm<br />của cả văn phòng</span>
        </h2>

        <div className="lb-banner__actions">
          <button type="button" className="mq-btn lb-banner__all" onClick={() => openSystem(0)} disabled={!system?.cards?.length}>
            Xem tất cả
          </button>
          <button type="button" className="mq-btn lb-banner__mine" onClick={openMine} disabled={loadingMine}>
            {loadingMine ? 'Đang mở…' : `Lookback của ${user ? 'tôi' : 'bạn'}`}
          </button>
        </div>

        <div className="lb-banner__bubbles" role="list">
          {(system?.cards || []).map((card, index) => {
            const bubble = STORY_BUBBLES[card.key];
            const look = BUBBLE_LOOKS[card.key];
            if (!bubble || !look) return null;
            return (
              <button key={card.key} type="button" role="listitem" className="lb-bubble" onClick={() => openSystem(index)}>
                <span className={`lb-bubble__disc lb-bubble__disc--${look.tone}`}><Glyph name={look.glyph} size={17} /></span>
                {bubble.label}
              </button>
            );
          })}
        </div>
      </div>

      {story && (
        <Suspense fallback={null}>
          <LookbackStory
            key={story.mode}
            year={year}
            mode={story.mode}
            cards={story.cards}
            startIndex={story.startIndex}
            sharedKeys={story.sharedKeys}
            onShare={share}
            onUnshare={unshare}
            onOpenMine={story.mode === 'system' ? openMine : undefined}
            onClose={closeStory}
          />
        </Suspense>
      )}
    </section>
  );
};

export default LookbackBanner;
