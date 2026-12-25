import React, { useEffect, useState } from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { getSeasonMoment, pad2, splitDuration } from '../../utils/season';
import SeasonGift from './SeasonGift';
import './season.css';

const LABELS = { christmas: 'Quà Giáng sinh', newyear: 'Quà năm mới', tet: 'Lì xì Tết' };

const inlineCountdown = ({ days, hours, minutes, seconds }) =>
  days ? `${days} ngày ${hours} giờ` : `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;

/** Thẻ mùa lễ trong EventsRow: đếm ngược tới Noel, giao thừa dương lịch, mùng 1 Tết, kèm quà mỗi ngày. Ngoài mùa trả null. */
const SeasonBanner = () => {
  const { season } = useTheme();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!season) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [season]);

  const moment = season ? getSeasonMoment(season, new Date(now)) : null;
  if (!moment) return null;

  return (
    <section className={`season-banner season-banner--${season}`} aria-label={LABELS[season]}>
      <SeasonGift
        event={season}
        moment={moment}
        countdown={moment.phase === 'countdown' ? inlineCountdown(splitDuration(moment.target - now)) : ''}
      />
    </section>
  );
};

export default SeasonBanner;
