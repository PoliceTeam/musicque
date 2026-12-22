import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { message } from 'antd';
import { useAuth } from '../../contexts/AuthContext';
import { getLookbackMine, getLookbackSystem, shareLookbackCard, unshareLookbackCard } from '../../services/api';
import { isLookbackSeason, lookbackYearOf, STORY_BUBBLES } from '../../utils/lookback';
import './lookback.css';

const LookbackStory = lazy(() => import('./LookbackStory'));

/** Banner "Lookback" trên Home: hàng bong bóng story của cả văn phòng + nút Lookback cá nhân. */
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
      message.success('Đã chia sẻ lên Hoạt động trực tiếp 🎉');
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
      message.success('Đã gỡ khỏi feed');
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
    <section className={`lb-banner${seen ? ' is-compact' : ''}`} aria-label={`Lookback ${year}`}>
      <div className="lb-banner__glow" aria-hidden="true" />
      <div className="lb-banner__intro">
        <span className="lb-banner__kicker">Nhìn lại một năm</span>
        <h2 className="lb-banner__year" data-text={year}>{year}</h2>
        <span className="lb-banner__sub">Lookback của cả văn phòng</span>
      </div>

      {!seen && <div className="lb-banner__bubbles" role="list">
        {(system?.cards || []).map((card, index) => {
          const bubble = STORY_BUBBLES[card.key];
          if (!bubble) return null;
          return (
            <button
              key={card.key}
              type="button"
              role="listitem"
              className="lb-bubble"
              style={{ animationDelay: `${index * 70}ms` }}
              onClick={() => openSystem(index)}
            >
              <span className="lb-bubble__ring">
                <span className="lb-bubble__icon">{bubble.icon}</span>
              </span>
              <span className="lb-bubble__label">{bubble.label}</span>
            </button>
          );
        })}
        {!system && Array.from({ length: 6 }, (_, index) => (
          <span key={index} className="lb-bubble lb-bubble--ghost" aria-hidden="true">
            <span className="lb-bubble__ring" />
          </span>
        ))}
      </div>}

      <div className="lb-banner__actions">
        <button type="button" className="lb-cta lb-cta--ghost" onClick={() => openSystem(0)} disabled={!system}>
          ▶ {seen ? 'Xem lại' : 'Xem tất cả'}
        </button>
        <button type="button" className="lb-cta" onClick={openMine} disabled={loadingMine}>
          {loadingMine ? 'Đang gói ghém kỷ niệm…' : `✨ Lookback của ${user ? 'tôi' : 'bạn'}`}
        </button>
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
