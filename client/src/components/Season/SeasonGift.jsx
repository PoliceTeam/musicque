import React, { useCallback, useEffect, useState } from 'react';
import { message } from 'antd';
import { useAuth } from '../../contexts/AuthContext';
import { getChristmasState, openChristmasGift } from '../../services/api';
import { GIFT_SEASON } from '../../utils/season';
import { presentGift } from '../../utils/christmasGift';
import { GiftBox, LixiArt, PoliteBurst, PoliteTree } from './SeasonArt';
import Fireworks from './Fireworks';
import GiftRevealOverlay from './GiftRevealOverlay';
import TetScene from './TetScene';
import YearMark from '../Lookback/YearMark';

// Ba mùa quà nối liền: Giáng sinh → Năm mới → Tết. Cùng một luật (mỗi ngày một hộp), khác hình và lời.
const LOOKS = {
  christmas: {
    login: 'Đăng nhập để mở hộp quà Giáng sinh',
    open: 'Mở quà',
    countdown: (left) => `Noel sau ${left}`,
    celebrate: () => 'Giáng sinh an lành!',
    daily: 'Mỗi ngày một hộp',
    again: 'Hôm nay bạn đã mở quà rồi, mai quay lại nhé!',
    Art: GiftBox,
  },
  newyear: {
    login: 'Đăng nhập để mở quà năm mới',
    open: 'Mở quà',
    countdown: (left, { year }) => `Sang ${year} còn ${left}`,
    celebrate: () => 'Chúc mừng năm mới!',
    daily: 'Mỗi ngày một hộp',
    again: 'Hôm nay bạn đã mở quà rồi, mai quay lại nhé!',
    Art: GiftBox,
  },
  tet: {
    login: 'Đăng nhập để bóc lì xì',
    open: 'Bóc lì xì',
    countdown: (left) => `Tết còn ${left}`,
    celebrate: ({ canChi }) => `Chúc mừng năm mới ${canChi}!`,
    daily: 'Mỗi ngày một bao lì xì',
    again: 'Hôm nay bạn đã bóc lì xì rồi, mai quay lại nhé!',
    Art: LixiArt,
  },
};

// Mùa dài (Tết hơn một tháng) thì dãy ngày không còn đọc được, chuyển sang đếm bằng chữ.
const MAX_DAY_DOTS = 12;

const Scenery = ({ event, moment }) => {
  if (event === 'christmas') return <PoliteTree />;
  if (event === 'tet') return <TetScene phase={moment.phase} year={moment.year} canChi={moment.canChi} />;
  return (
    <>
      {moment.phase === 'countdown' ? <PoliteBurst /> : <Fireworks />}
      <span className="season-year" aria-hidden="true"><YearMark year={moment.year} color="var(--pt-yellow)" /></span>
    </>
  );
};

/**
 * Thẻ quà mùa lễ. Hạng quà, số ngày và luật do server trả ở /api/christmas/state; thẻ chỉ trình bày.
 * event: mùa đang hiển thị · moment: mốc đếm ngược (getSeasonMoment) · countdown: chuỗi thời gian còn lại, rỗng khi đã tới.
 */
const SeasonGift = ({ event = 'christmas', moment, countdown = '' }) => {
  const { user, requireAuth, setBalance } = useAuth();
  const [state, setState] = useState(null);
  const [opening, setOpening] = useState(false);
  const [revealed, setRevealed] = useState(null);
  // { gift: null | gift, balance }, khác null là đang chiếu hiệu ứng toàn màn hình.
  const [overlay, setOverlay] = useState(null);
  const look = LOOKS[event];

  // DEV: ?giftPreview=<hạng>[&noel] xem hiệu ứng mà không mở quà thật (candy…star, sparkler…firework, seed…lixi).
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const params = new URLSearchParams(window.location.search);
    const tier = params.get('giftPreview');
    if (!tier) return undefined;
    const gift = presentGift(tier);
    const noel = params.has('noel');
    const timer = setTimeout(() => setOverlay({
      preview: true,
      event: gift.event,
      gift: { tier, emoji: gift.emoji, label: gift.label, amount: (gift.rarity === 'legendary' ? 100 : 30) * (noel ? 2 : 1), noel, wish: 'Chúc mọi PR của bạn đều được approve ngay lần đầu.' },
    }), 600);
    return () => clearTimeout(timer);
  }, []);

  const load = useCallback(async () => {
    try {
      const { data } = await getChristmasState();
      setState(data);
    } catch {
      /* thẻ vẫn hiện, chỉ thiếu hộp quà */
    }
  }, []);

  // Đổi mùa giữa chừng (trang mở qua nửa đêm) thì hỏi lại server và bỏ quà của mùa trước.
  useEffect(() => {
    setRevealed(null);
    load();
  }, [load, user?._id, event]);

  const handleOpen = async () => {
    if (opening) return;
    if (!requireAuth(look.login)) return;
    setOpening(true);
    setOverlay({ gift: null, event });
    try {
      const { data } = await openChristmasGift();
      if (data.alreadyOpened) {
        setOverlay(null);
        setOpening(false);
        setRevealed(data.gift);
        message.info(look.again);
        load();
        return;
      }
      setOverlay({ gift: data.gift, balance: data.balance, event });
    } catch (error) {
      setOverlay(null);
      setOpening(false);
      message.error(error?.response?.data?.message || 'Không mở được quà, thử lại nhé');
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

  const today = state?.active ? revealed || state.todayGift : null;
  const canOpen = Boolean(state?.active) && !today;
  const days = state?.active ? state.season?.days || [] : [];
  const opened = new Set(state?.openedDays);
  if (today && state) opened.add(state.today);
  const best = Math.max(0, ...(state?.tiers || []).map((tier) => tier.amount)) * (state?.noel ? 2 : 1);

  const greeting = countdown ? look.countdown(countdown, moment) : look.celebrate(moment);
  const note = () => {
    if (!state) return 'Chúc cả team một mùa lễ ấm áp.';
    if (canOpen) return state.noel ? `Hôm nay quà nhân đôi, tới ${best} PC.` : `${look.daily}, tới ${best} PC.`;
    if (event === 'christmas' && new Date().getDate() < GIFT_SEASON.startDay) return `Hộp quà dưới cây thông mở từ ${GIFT_SEASON.startDay}/12.`;
    return 'Mùa quà đã khép lại, hẹn bạn mùa sau.';
  };

  return (
    <div className={`xmas${today ? ' xmas--opened' : ''}`}>
      {overlay && <GiftRevealOverlay event={overlay.event} gift={overlay.gift} onClose={closeOverlay} />}
      <Scenery event={event} moment={moment} />

      {today ? (
        <span className={`xmas__prize${revealed ? ' is-new' : ''}`} aria-hidden="true">{today.emoji}</span>
      ) : (
        // Hộp quà cũng bấm được bằng chuột; bàn phím và trình đọc màn hình dùng nút bên cạnh.
        <span className={`xmas__art${canOpen ? ' is-ready' : ''}${opening ? ' is-opening' : ''}`} onClick={canOpen ? handleOpen : undefined} aria-hidden="true">
          <look.Art />
        </span>
      )}

      <div className="xmas__body">
        <h2 className="season-banner__title">
          {today ? today.label : greeting}
          {today && <span className="xmas__amount">+{today.amount} PC</span>}
        </h2>
        <p className="season-banner__sub" title={today?.wish}>{today ? today.wish : note()}</p>

        <div className="xmas__foot">
          {canOpen && (
            <button type="button" className="mq-btn mq-btn--coin xmas__open" onClick={handleOpen} disabled={opening}>
              {opening ? 'Đang mở…' : user ? look.open : `Đăng nhập để ${look.open.toLowerCase()}`}
            </button>
          )}
          {today && countdown && <span className="xmas__count">{greeting}</span>}
          {user && days.length > MAX_DAY_DOTS && (
            <span className="xmas__count">Đã mở {opened.size}/{days.length} ngày</span>
          )}
          {user && days.length > 0 && days.length <= MAX_DAY_DOTS && (
            <span className="xmas__days" role="img" aria-label={`Bạn đã mở ${opened.size} trên ${days.length} hộp quà`}>
              {days.map((key) => {
                const [, month, day] = key.split('-').map(Number);
                const isOpened = opened.has(key);
                return (
                  <i
                    key={key}
                    className={`${isOpened ? 'is-opened' : ''}${key === state.today ? ' is-today' : ''}`}
                    title={`${day}/${month}${isOpened ? ', đã mở' : ''}`}
                  >
                    {day}
                  </i>
                );
              })}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default SeasonGift;
