import React, { useEffect, useState } from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { getSeasonMoment, pad2, splitDuration } from '../../utils/season';
import ChristmasGift from './ChristmasGift';
import Fireworks from './Fireworks';
import './season.css';

const COPY = {
  christmas: {
    countdown: { kicker: 'Merry Christmas', title: 'Giáng sinh đang tới gần', sub: 'Còn lại tới đêm Noel 24/12' },
    celebrate: { kicker: 'Merry Christmas', title: 'Giáng sinh an lành! 🎄', sub: 'Chúc cả team một mùa lễ ấm áp, nhiều niềm vui' },
  },
  newyear: {
    countdown: { kicker: 'Happy New Year', title: 'Đếm ngược năm mới', sub: 'Còn lại tới giao thừa dương lịch' },
    celebrate: { kicker: 'Happy New Year', title: 'Chúc mừng năm mới', sub: 'Năm mới bùng nổ, deploy nào cũng xanh!' },
  },
};

const UNITS = [
  ['days', 'ngày'],
  ['hours', 'giờ'],
  ['minutes', 'phút'],
  ['seconds', 'giây'],
];

const SeasonBanner = () => {
  const { season } = useTheme();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!season) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [season]);

  if (!season) return null;

  const moment = getSeasonMoment(season, new Date(now));
  const copy = COPY[season][moment.phase];
  const left = splitDuration(moment.target - now);
  const lastMinute = moment.phase === 'countdown' && moment.target - now <= 60_000;

  return (
    <section className={`season-banner season-banner--${season}`} aria-label={copy.title}>
      {season === 'christmas' && <div className="season-banner__snowbank" aria-hidden="true" />}
      {season === 'newyear' && moment.phase === 'celebrate' && <Fireworks />}

      <div className="season-banner__main">
      <div className="season-banner__intro">
        <span className="season-banner__kicker">{copy.kicker}</span>
        <h2 className="season-banner__title">
          {copy.title}
          {season === 'newyear' && moment.phase === 'celebrate' && (
            <span className="season-banner__year"> {moment.year}</span>
          )}
        </h2>
        <span className="season-banner__sub">{copy.sub}</span>
      </div>

      {moment.phase === 'countdown' && (
        <div className={`season-banner__clock${lastMinute ? ' is-final' : ''}`} role="timer" aria-live="off">
          {UNITS.map(([key, unit]) => (
            <div key={key} className="season-banner__cell">
              <strong>{pad2(left[key])}</strong>
              <span>{unit}</span>
            </div>
          ))}
        </div>
      )}
      </div>

      {season === 'christmas' ? (
        <ChristmasGift />
      ) : (
        <div className="season-banner__deco" aria-hidden="true">
          {moment.phase === 'celebrate' ? '🎆' : '🥂'}
        </div>
      )}
    </section>
  );
};

export default SeasonBanner;
