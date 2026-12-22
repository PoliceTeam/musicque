import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CloseOutlined, LeftOutlined, RightOutlined, SoundOutlined, MutedOutlined, ShareAltOutlined, CheckOutlined } from '@ant-design/icons';
import LookbackCard from './LookbackCards';
import UserAvatar from '../Avatar/UserAvatar';
import { generateTTS } from '../../services/api';
import { cardDuration, SHAREABLE_KEYS } from '../../utils/lookback';
import './lookback.css';

const HOLD_THRESHOLD_MS = 220;

/**
 * Trình xem story toàn màn hình kiểu Facebook Story.
 * mode: 'system' (cả văn phòng) | 'personal' (của mình, có nút chia sẻ) | 'shared' (thẻ người khác chia sẻ)
 */
const LookbackStory = ({
  cards,
  year,
  startIndex = 0,
  mode = 'system',
  owner = null,
  sharedKeys = [],
  onShare,
  onUnshare,
  onOpenMine,
  onClose,
}) => {
  const [index, setIndex] = useState(() => Math.min(startIndex, Math.max(cards.length - 1, 0)));
  const [holding, setHolding] = useState(false);
  const [audioHold, setAudioHold] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const [muted, setMuted] = useState(false);
  const [shared, setShared] = useState(() => new Set(sharedKeys));
  const [sharing, setSharing] = useState(false);

  const fillRefs = useRef([]);
  const elapsedRef = useRef(0);
  const pressRef = useRef({ at: 0, timer: 0 });

  const card = cards[index];
  // `suspended` dừng cả hình lẫn tiếng; đang đọc lời nhắn thì chỉ dừng đồng hồ, hoạt cảnh vẫn chạy.
  const suspended = holding || hidden;
  const paused = suspended || audioHold;
  const who = mode === 'shared' ? owner?.displayName || 'họ' : 'bạn';

  const indexRef = useRef(index);
  indexRef.current = index;

  const go = useCallback(
    (delta) => {
      const next = indexRef.current + delta;
      if (next >= cards.length) {
        onClose();
        return;
      }
      setIndex(Math.max(0, next));
    },
    [cards.length, onClose],
  );

  // Tạo giọng đọc ngay khi mở story để kịp có tiếng khi tới thẻ lời nhắn (TTS có thể mất hàng chục giây).
  useEffect(() => {
    cards.filter((item) => item.songId).forEach((item) => generateTTS(item.songId).catch(() => {}));
  }, [cards]);

  // Reset tiến độ mỗi khi đổi thẻ.
  useEffect(() => {
    elapsedRef.current = 0;
    setAudioHold(false);
    fillRefs.current.forEach((fill, fillIndex) => {
      if (fill) fill.style.transform = `scaleX(${fillIndex < index ? 1 : 0})`;
    });
  }, [index]);

  // Đồng hồ story: rAF, cập nhật thanh tiến độ trực tiếp vào DOM để không render lại 60fps.
  useEffect(() => {
    if (!card || paused) return undefined;
    const duration = cardDuration(card.key);
    let frame = 0;
    let last = performance.now();
    const tick = (now) => {
      elapsedRef.current += now - last;
      last = now;
      const progress = Math.min(1, elapsedRef.current / duration);
      const fill = fillRefs.current[index];
      if (fill) fill.style.transform = `scaleX(${progress})`;
      if (progress >= 1) {
        go(1);
        return;
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [card, index, paused, go]);

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowRight') go(1);
      else if (event.key === 'ArrowLeft') go(-1);
      else if (event.key === ' ' && !event.target.closest?.('button')) {
        event.preventDefault();
        setHolding((value) => !value);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [go, onClose]);

  // Giữ chuột/ngón tay = tạm dừng; chạm nhanh = chuyển thẻ (30% trái = lùi).
  const onPointerDown = (event) => {
    if (event.button) return;
    // Nút bên trong thẻ tự xử lý, không tính là chạm để chuyển thẻ.
    if (event.target.closest('button')) return;
    pressRef.current.at = performance.now();
    pressRef.current.timer = window.setTimeout(() => setHolding(true), HOLD_THRESHOLD_MS);
  };
  const onPointerUp = (event) => {
    window.clearTimeout(pressRef.current.timer);
    const pressedAt = pressRef.current.at;
    pressRef.current.at = 0;
    if (!pressedAt) return;
    setHolding(false);
    if (performance.now() - pressedAt >= HOLD_THRESHOLD_MS) return;
    const rect = event.currentTarget.getBoundingClientRect();
    go(event.clientX - rect.left < rect.width * 0.3 ? -1 : 1);
  };
  const onPointerLeave = () => {
    window.clearTimeout(pressRef.current.timer);
    pressRef.current.at = 0;
    setHolding(false);
  };

  const toggleShare = async () => {
    if (sharing) return;
    const { key } = card;
    const removing = shared.has(key);
    setSharing(true);
    const ok = await (removing ? onUnshare : onShare)(key);
    setSharing(false);
    if (!ok) return;
    setShared((prev) => {
      const next = new Set(prev);
      if (removing) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  if (!card) return null;

  const canShare = mode === 'personal' && SHAREABLE_KEYS.has(card.key);
  const isShared = shared.has(card.key);
  const title =
    mode === 'system' ? `Lookback ${year} · Văn phòng` : mode === 'personal' ? `Lookback ${year} của bạn` : `Lookback ${year} của ${who}`;

  return createPortal(
    <div className={`lb-story lb-story--${card.key}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="lb-story__backdrop" onClick={onClose} />

      {index > 0 && (
        <button type="button" className="lb-story__nav lb-story__nav--prev" onClick={() => go(-1)} aria-label="Thẻ trước">
          <LeftOutlined />
        </button>
      )}

      <div className={`lb-story__frame${suspended ? ' is-paused' : ''}`}>
        <div className="lb-story__progress">
          {cards.map((item, barIndex) => (
            <span key={item.key} className="lb-story__bar">
              <span className="lb-story__fill" ref={(node) => { fillRefs.current[barIndex] = node; }} />
            </span>
          ))}
        </div>

        <header className="lb-story__head">
          {mode === 'shared' && owner ? (
            <UserAvatar name={owner.displayName} avatarId={owner.avatarId} user={{ _id: owner.userId, color: owner.color }} size={28} />
          ) : (
            <span className="lb-story__logo" aria-hidden="true">{String(year).slice(-2)}</span>
          )}
          <span className="lb-story__title">{title}</span>
          <button type="button" className="lb-story__icon" onClick={() => setMuted((value) => !value)} aria-label={muted ? 'Bật tiếng' : 'Tắt tiếng'}>
            {muted ? <MutedOutlined /> : <SoundOutlined />}
          </button>
          <button type="button" className="lb-story__icon" onClick={onClose} aria-label="Đóng">
            <CloseOutlined />
          </button>
        </header>

        <div
          className="lb-story__stage"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerLeave}
          onContextMenu={(event) => event.preventDefault()}
        >
          <LookbackCard
            key={`${card.key}-${index}`}
            card={card}
            year={year}
            who={who}
            muted={muted}
            suspended={suspended}
            onAudioHold={setAudioHold}
            onOpenMine={onOpenMine}
          />
        </div>

        {canShare && (
          <footer className="lb-story__foot">
            <button
              type="button"
              className={`lb-share${isShared ? ' is-done' : ''}`}
              onClick={toggleShare}
              disabled={sharing}
            >
              {isShared ? <CheckOutlined /> : <ShareAltOutlined />}
              {sharing ? 'Đang xử lý…' : isShared ? 'Đã chia sẻ · Gỡ khỏi feed' : 'Chia sẻ lên feed'}
            </button>
            {card.key === 'me_pc' && !isShared && (
              <small className="lb-share__note">Mọi người sẽ thấy số dư ví của bạn</small>
            )}
          </footer>
        )}
        {paused && holding && <span className="lb-story__paused">Tạm dừng</span>}
      </div>

      {index < cards.length - 1 && (
        <button type="button" className="lb-story__nav lb-story__nav--next" onClick={() => go(1)} aria-label="Thẻ tiếp theo">
          <RightOutlined />
        </button>
      )}
    </div>,
    document.body,
  );
};

export default LookbackStory;
