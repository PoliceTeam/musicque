import React, { useCallback, useContext, useEffect, useState } from 'react';
import { message } from 'antd';
import { useAuth } from '../../contexts/AuthContext';
import { PlaylistContext } from '../../contexts/PlaylistContext';
import { getChristmasState, openChristmasGift } from '../../services/api';
import { GIFT_SEASON, giftSeasonDays } from '../../utils/season';
import GiftRevealOverlay from './GiftRevealOverlay';
import { presentGift } from '../../utils/christmasGift';

/** Hộp quà dưới cây thông: mỗi ngày 18–26/12 mở một hộp, nhận PC; đêm Noel x2. */
const ChristmasGift = () => {
  const { user, requireAuth, setBalance } = useAuth();
  const { socket } = useContext(PlaylistContext) || {};
  const [state, setState] = useState(null);
  const [opening, setOpening] = useState(false);
  const [revealed, setRevealed] = useState(null);
  // { gift: null | gift, balance } — khác null là đang chiếu hiệu ứng toàn màn hình.
  const [overlay, setOverlay] = useState(null);

  // DEV: ?giftPreview=candy|cookie|sock|bell|star[&noel] xem hiệu ứng mà không mở quà thật.
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const params = new URLSearchParams(window.location.search);
    const tier = params.get('giftPreview');
    if (!tier) return undefined;
    const look = presentGift(tier);
    const noel = params.has('noel');
    const timer = setTimeout(() => setOverlay({
      preview: true,
      gift: { tier, emoji: look.emoji, label: look.label, amount: (tier === 'star' ? 100 : 30) * (noel ? 2 : 1), noel, wish: 'Chúc mọi PR của bạn đều được approve ngay lần đầu.' },
    }), 600);
    return () => clearTimeout(timer);
  }, []);

  const load = useCallback(async () => {
    try {
      const { data } = await getChristmasState();
      setState(data);
    } catch {
      /* banner vẫn hiện, chỉ thiếu hộp quà */
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, user?._id]);

  // Người khác mở quà → cập nhật dải "vừa mở" mà không cần gọi lại API.
  useEffect(() => {
    if (!socket) return undefined;
    const onActivity = (event) => {
      if (event?.type !== 'christmas_gift') return;
      setState((prev) => prev && {
        ...prev,
        recent: [
          { displayName: event.displayName, emoji: event.emoji, amount: event.amount, openedAt: event.timestamp },
          ...prev.recent,
        ].slice(0, 8),
      });
    };
    socket.on('activity_event', onActivity);
    return () => socket.off('activity_event', onActivity);
  }, [socket]);

  const handleOpen = async () => {
    if (opening) return;
    if (!requireAuth('Đăng nhập để mở hộp quà Giáng sinh')) return;
    setOpening(true);
    setOverlay({ gift: null });
    try {
      const { data } = await openChristmasGift();
      if (data.alreadyOpened) {
        setOverlay(null);
        setOpening(false);
        setRevealed(data.gift);
        message.info('Hôm nay bạn đã mở quà rồi, mai quay lại nhé!');
        load();
        return;
      }
      setOverlay({ gift: data.gift, balance: data.balance });
    } catch (error) {
      setOverlay(null);
      setOpening(false);
      message.error(error?.response?.data?.message || 'Không mở được hộp quà, thử lại nhé');
    }
  };

  const closeOverlay = useCallback(() => {
    if (overlay?.gift && !overlay.preview) {
      setRevealed(overlay.gift);
      if (typeof overlay.balance === 'number') setBalance(overlay.balance);
    }
    setOverlay(null);
    setOpening(false);
    load();
  }, [overlay, load, setBalance]);

  if (!state) return <div className="xmas-gift xmas-gift--loading" aria-hidden="true" />;

  if (!state.active) {
    const before = new Date().getDate() < GIFT_SEASON.startDay;
    return (
      <div className="xmas-gift xmas-gift--closed">
        <span className="xmas-gift__tree" aria-hidden="true">🎄</span>
        <span className="xmas-gift__hint">
          {before
            ? `Hộp quà dưới cây thông mở từ ${GIFT_SEASON.startDay}/12`
            : state.totalReceived > 0
              ? `Mùa quà đã khép lại — bạn nhận ${state.totalReceived} PC`
              : 'Mùa quà đã khép lại, hẹn năm sau!'}
        </span>
      </div>
    );
  }

  const today = revealed || state.todayGift;
  const days = giftSeasonDays(Number(state.today.slice(0, 4)));
  const opened = new Set(state.openedDays);

  return (
    <div className="xmas-gift">
      {overlay && <GiftRevealOverlay gift={overlay.gift} onClose={closeOverlay} />}
      <div className="xmas-gift__stage">
        {today ? (
          <div className={`xmas-gift__card${revealed ? ' is-new' : ''}`}>
            <span className="xmas-gift__emoji" aria-hidden="true">{today.emoji}</span>
            <div className="xmas-gift__card-body">
              <strong>
                {today.label} <em>+{today.amount} PC</em>
                {today.noel && <span className="xmas-gift__x2">x2 Noel</span>}
              </strong>
              <span>{today.wish}</span>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className={`xmas-gift__box${opening ? ' is-opening' : ''}`}
            onClick={handleOpen}
            disabled={opening}
            aria-label="Mở hộp quà Giáng sinh hôm nay"
          >
            <span className="xmas-gift__lid" aria-hidden="true" />
            <span className="xmas-gift__body" aria-hidden="true" />
            <span className="xmas-gift__label">{opening ? 'Đang mở…' : user ? 'Mở quà hôm nay' : 'Đăng nhập mở quà'}</span>
          </button>
        )}
      </div>

      <div className="xmas-gift__meta">
        <div className="xmas-gift__days" aria-label={`Đã mở ${opened.size}/${days.length} ngày`}>
          {days.map((key) => (
            <span
              key={key}
              className={`xmas-gift__day${opened.has(key) ? ' is-opened' : ''}${key === state.today ? ' is-today' : ''}`}
              title={`${Number(key.slice(8))}/12${opened.has(key) ? ' — đã mở' : ''}`}
            >
              {Number(key.slice(8))}
            </span>
          ))}
        </div>
        <span className="xmas-gift__note">
          {state.noel ? '🔔 Hôm nay quà nhân đôi!' : 'Mỗi ngày 1 hộp · 24–25/12 quà x2'}
        </span>
        {state.recent.length > 0 && (
          <span className="xmas-gift__recent">
            Vừa mở: {state.recent.slice(0, 3).map((item) => `${item.displayName} ${item.emoji || '🎁'}+${item.amount}`).join(' · ')}
          </span>
        )}
      </div>
    </div>
  );
};

export default ChristmasGift;
