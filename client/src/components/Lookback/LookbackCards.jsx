import React, { useEffect, useRef, useState } from 'react';
import { generateTTS } from '../../services/api';
import {
  ARCHETYPE_VISUALS,
  DAY_LABELS,
  DAY_SHORT,
  formatCompact,
  formatDayMonth,
  formatNumber,
  heatLevel,
  hourRange,
  peakMood,
  sparkline,
  spiralPositions,
  youtubeThumb,
} from '../../utils/lookback';
import { CountUp, Equalizer, Particles, Person, RecordSleeve, Typewriter, Vinyl } from './LookbackParts';

const delay = (ms) => ({ animationDelay: `${ms}ms` });

/* ── Hệ thống ─────────────────────────────────────────────────────────── */

const IntroCard = ({ card, year }) => {
  const digits = String(year).split('');
  const tiles = [
    { label: 'bài hát được gửi', value: card.songs },
    { label: 'giờ mở phiên', value: card.sessionHours },
    { label: 'lượt vote', value: card.votes },
    { label: 'tin nhắn', value: card.messages },
  ];
  return (
    <div className="lb-card lb-card--intro">
      <div className="lb-aurora" aria-hidden="true" />
      <Particles count={14} glyphs={['♪', '♫', '♩', '✦']} className="lb-particles--notes" />
      <p className="lb-kicker lb-rise" style={delay(100)}>Lookback</p>
      <h2 className="lb-year" aria-label={String(year)}>
        {digits.map((digit, index) => (
          <span key={index} className="lb-year__digit" style={delay(250 + index * 140)}>
            {digit}
          </span>
        ))}
      </h2>
      <Vinyl size={120} className="lb-pop lb-intro__vinyl" />
      <div className="lb-tiles">
        {tiles.map((tile, index) => (
          <div key={tile.label} className="lb-tile lb-rise" style={delay(1300 + index * 180)}>
            <strong><CountUp value={tile.value} delay={1400 + index * 180} format={formatCompact} /></strong>
            <span>{tile.label}</span>
          </div>
        ))}
      </div>
      <p className="lb-caption lb-rise" style={delay(2400)}>
        {formatNumber(card.participants)} người đã cùng nhau viết nên năm nay
      </p>
    </div>
  );
};

const TopSongsCard = ({ card }) => {
  const [first, ...rest] = card.songs;
  return (
    <div className="lb-card lb-card--top">
      <div className="lb-spotlight" aria-hidden="true" />
      <p className="lb-kicker lb-rise">Bài hát của năm</p>
      <div className="lb-pop" style={delay(300)}>
        <RecordSleeve youtubeId={first.youtubeId} title={first.title} size={210} />
      </div>
      <div className="lb-top__first lb-rise" style={delay(1100)}>
        <span className="lb-rank">#1</span>
        <h3 className="lb-title-clamp">{first.title}</h3>
        <p className="lb-muted">
          Được gửi {formatNumber(first.count)} lần · {formatNumber(first.upvotes)} upvote
        </p>
      </div>
      <ol className="lb-top__list">
        {rest.map((song, index) => (
          <li key={song.youtubeId || song.title} className="lb-slide-in" style={delay(1600 + index * 220)}>
            <span className="lb-top__rank">{index + 2}</span>
            {song.youtubeId && <img src={youtubeThumb(song.youtubeId, 'default')} alt="" />}
            <span className="lb-top__title">{song.title}</span>
            <span className="lb-top__count">×{song.count}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};

const HeatmapCard = ({ card }) => {
  const max = card.peak.count;
  return (
    <div className="lb-card lb-card--heat">
      <p className="lb-kicker lb-rise">Nhịp đập văn phòng</p>
      <h3 className="lb-headline lb-rise" style={delay(150)}>Cả phòng rộn ràng nhất vào</h3>
      <div className="lb-heat" role="img" aria-label="Biểu đồ hoạt động theo giờ trong tuần">
        {card.grid.map((row, day) => (
          <div key={day} className="lb-heat__row">
            <span className="lb-heat__day">{DAY_SHORT[day]}</span>
            {row.map((count, hour) => {
              const isPeak = day === card.peak.day && hour === card.peak.hour;
              return (
                <span
                  key={hour}
                  className={`lb-heat__cell lb-heat__cell--${heatLevel(count, max)}${isPeak ? ' is-peak' : ''}`}
                  style={{ animationDelay: `${300 + (hour * 7 + day) * 9}ms` }}
                />
              );
            })}
          </div>
        ))}
        <div className="lb-heat__axis">
          {[0, 6, 12, 18].map((hour) => (
            <span key={hour} style={{ left: `${(hour / 24) * 100}%` }}>{hour}h</span>
          ))}
        </div>
      </div>
      <div className="lb-heat__peak lb-pop" style={delay(2200)}>
        <strong>{DAY_LABELS[card.peak.day]}</strong>
        <span>{hourRange(card.peak.hour)}</span>
      </div>
      <p className="lb-caption lb-rise" style={delay(2700)}>{peakMood(card.peak.hour)}</p>
    </div>
  );
};

/** Lời nhắn được đọc lại bằng chính TTS của hệ thống. */
const DedicationCard = ({ card, muted, suspended, onAudioHold, personal, who }) => {
  const audioRef = useRef(null);
  const suspendedRef = useRef(suspended);
  const resumeRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [audioUrl, setAudioUrl] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const fetchAudio = async (attempt = 0) => {
      try {
        const response = await generateTTS(card.songId, { signal: controller.signal });
        if (cancelled) return;
        const { audioUrl: url, pending, retryAfterMs } = response.data || {};
        if (url) {
          const base = import.meta.env.VITE_API_URL || '';
          setAudioUrl(/^https?:\/\//i.test(url) ? url : `${base}${url}`);
        } else if (pending && attempt < 10) {
          window.setTimeout(() => !cancelled && fetchAudio(attempt + 1), retryAfterMs || 1500);
        }
      } catch {
        // TTS hỏng thì vẫn còn chữ, không cần báo lỗi
      }
    };
    fetchAudio();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [card.songId]);

  useEffect(() => {
    if (!audioUrl) return undefined;
    const audio = new Audio(audioUrl);
    audioRef.current = audio;
    audio.muted = muted;
    const start = window.setTimeout(() => {
      if (suspendedRef.current) resumeRef.current = true;
      else audio.play().catch(() => {});
    }, 1800);
    const onPlay = () => {
      setPlaying(true);
      onAudioHold?.(true);
    };
    const onStop = () => {
      setPlaying(false);
      onAudioHold?.(false);
    };
    audio.addEventListener('play', onPlay);
    audio.addEventListener('ended', onStop);
    audio.addEventListener('pause', onStop);
    audio.addEventListener('error', onStop);
    return () => {
      window.clearTimeout(start);
      audio.pause();
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('ended', onStop);
      audio.removeEventListener('pause', onStop);
      audio.removeEventListener('error', onStop);
      onAudioHold?.(false);
    };
  }, [audioUrl, onAudioHold]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
  }, [muted]);

  // Giữ để dừng thì giọng đọc dừng theo, thả ra đọc tiếp.
  useEffect(() => {
    suspendedRef.current = suspended;
    const audio = audioRef.current;
    if (!audio) return;
    if (suspended && !audio.paused) {
      resumeRef.current = true;
      audio.pause();
    } else if (!suspended && resumeRef.current) {
      resumeRef.current = false;
      audio.play().catch(() => {});
    }
  }, [suspended]);

  const replay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    audio.play().catch(() => {});
  };

  return (
    <div className="lb-card lb-card--letter">
      <Particles count={10} glyphs={['💌', '✨', '💗']} className="lb-particles--float" />
      <p className="lb-kicker lb-rise">
        {personal ? `Lời nhắn được yêu thích nhất của ${who}` : 'Lời nhắn được yêu thích nhất năm'}
      </p>
      <div className="lb-envelope" aria-hidden="true">
        <div className="lb-envelope__back" />
        <div className="lb-envelope__letter" />
        <div className="lb-envelope__front" />
        <div className="lb-envelope__flap" />
      </div>
      <blockquote className="lb-letter">
        <span className="lb-letter__quote" aria-hidden="true">“</span>
        <Typewriter text={card.message} delay={1500} />
      </blockquote>
      <div className="lb-letter__meta lb-rise" style={delay(1800)}>
        {!personal && <Person person={card.author} size={28} />}
        <span className="lb-muted">gửi kèm “{card.title}” · {formatNumber(card.upvotes)} upvote</span>
      </div>
      <button
        type="button"
        className="lb-chip lb-rise"
        style={delay(2000)}
        onClick={replay}
        disabled={!audioUrl}
      >
        <Equalizer active={playing && !muted} />
        {audioUrl ? (playing ? 'Đang đọc…' : 'Nghe lại') : 'Đang chuẩn bị giọng đọc…'}
      </button>
    </div>
  );
};

const EconomyCard = ({ card }) => {
  const maxRounds = Math.max(1, ...card.games.map((game) => game.rounds));
  return (
    <div className="lb-card lb-card--economy">
      <Particles count={22} glyphs={['coin']} className="lb-particles--coins" />
      <p className="lb-kicker lb-rise">Nền kinh tế Polite Coin</p>
      <div className="lb-economy__total lb-pop" style={delay(200)}>
        <strong><CountUp value={card.spent} duration={2200} delay={300} format={formatCompact} /></strong>
        <span>PC đã được chi ra</span>
      </div>
      {card.games.length > 0 && (
        <div className="lb-bars">
          <p className="lb-muted">Sòng đông khách nhất</p>
          {card.games.map((game, index) => (
            <div key={game.game} className="lb-bar lb-rise" style={delay(900 + index * 200)}>
              <span className="lb-bar__label">{game.label}</span>
              <span className="lb-bar__track">
                <span
                  className="lb-bar__fill"
                  style={{ '--lb-fill': `${(game.rounds / maxRounds) * 100}%`, ...delay(1100 + index * 200) }}
                />
              </span>
              <span className="lb-bar__value">{formatCompact(game.rounds)} lượt</span>
            </div>
          ))}
        </div>
      )}
      <div className="lb-duo">
        {card.biggestStake && (
          <div className="lb-duo__item lb-flip-in" style={delay(1900)}>
            <span className="lb-duo__icon">🎲</span>
            <span className="lb-muted">Ván cược lớn nhất</span>
            <strong>{formatNumber(card.biggestStake.amount)} PC</strong>
            <Person person={card.biggestStake} size={22} />
            {card.biggestStake.game && <small>{card.biggestStake.game}</small>}
          </div>
        )}
        {card.biggestWin && (
          <div className="lb-duo__item lb-flip-in" style={delay(2200)}>
            <span className="lb-duo__icon">💰</span>
            <span className="lb-muted">Ván lãi đậm nhất</span>
            <strong>+{formatNumber(card.biggestWin.amount)} PC</strong>
            <Person person={card.biggestWin} size={22} />
            {card.biggestWin.game && <small>{card.biggestWin.game}</small>}
          </div>
        )}
      </div>
      {card.dataSince && (
        <p className="lb-footnote">Số liệu tính từ {formatDayMonth(card.dataSince)}</p>
      )}
    </div>
  );
};

const AWARD_ICONS = { dj: '🎧', loved: '💖', chatter: '📢', shark: '🦈' };

const HallOfFameCard = ({ card }) => (
  <div className="lb-card lb-card--fame">
    <div className="lb-rays" aria-hidden="true" />
    <p className="lb-kicker lb-rise">Bảng vàng</p>
    <h3 className="lb-headline lb-rise" style={delay(150)}>Những cái tên làm nên năm</h3>
    <div className="lb-fame">
      {card.awards.map((award, index) => (
        <div key={award.award} className="lb-flipcard" style={{ '--lb-flip-delay': `${900 + index * 550}ms` }}>
          <div className="lb-flipcard__inner">
            <div className="lb-flipcard__face lb-flipcard__face--front">
              <span className="lb-flipcard__icon">{AWARD_ICONS[award.award]}</span>
              <span>{award.label}</span>
              <span className="lb-flipcard__q">?</span>
            </div>
            <div className="lb-flipcard__face lb-flipcard__face--back">
              <span className="lb-flipcard__label">{AWARD_ICONS[award.award]} {award.label}</span>
              <Person person={award.winner} size={56} className="lb-person--stack" />
              <strong>{formatNumber(award.winner.value)} {award.unit}</strong>
            </div>
          </div>
        </div>
      ))}
    </div>
    <p className="lb-muted lb-rise" style={delay(3000)}>Mỗi người chỉ nhận một danh hiệu</p>
  </div>
);

const OutroCard = ({ card, year, onOpenMine }) => {
  const positions = spiralPositions(card.people.length, 44);
  return (
    <div className="lb-card lb-card--outro">
      <div className="lb-aurora lb-aurora--warm" aria-hidden="true" />
      <div className="lb-galaxy" aria-hidden="true">
        <div className="lb-galaxy__orbit">
          {card.people.map((person, index) => (
            <span
              key={person.userId}
              className="lb-galaxy__star"
              style={{
                '--lb-x': `${positions[index].x}%`,
                '--lb-y': `${positions[index].y}%`,
                animationDelay: `${200 + index * 45}ms`,
              }}
              title={person.displayName}
            >
              <Person person={person} size={30} className="lb-person--bare" />
            </span>
          ))}
        </div>
        <div className="lb-galaxy__core lb-pop" style={delay(1600)}>
          <strong>{formatNumber(card.count)}</strong>
          <span>người</span>
        </div>
      </div>
      <h3 className="lb-headline lb-rise" style={delay(2000)}>Cảm ơn vì một {year} thật “chill”</h3>
      <p className="lb-caption lb-rise" style={delay(2300)}>Hẹn gặp lại ở playlist năm sau 🎶</p>
      {onOpenMine && (
        <button
          type="button"
          className="lb-cta lb-rise"
          style={delay(2600)}
          onClick={onOpenMine}
        >
          ✨ Xem Lookback của bạn
        </button>
      )}
    </div>
  );
};

/* ── Cá nhân ──────────────────────────────────────────────────────────── */

const MyNumbersCard = ({ card, year, who }) => {
  const tiles = [
    { label: 'bài đã gửi', value: card.songsAdded, icon: '🎵' },
    { label: 'bài được phát', value: card.songsPlayed, icon: '▶️' },
    { label: 'upvote nhận về', value: card.upvotesReceived, icon: '💖' },
    { label: 'lượt vote đã bấm', value: card.votesCast, icon: '👆' },
    { label: 'tin nhắn', value: card.messages, icon: '💬' },
  ];
  return (
    <div className="lb-card lb-card--mine">
      <div className="lb-aurora" aria-hidden="true" />
      <p className="lb-kicker lb-rise">Năm {year} của {who}</p>
      <h3 className="lb-headline lb-headline--xl lb-rise" style={delay(150)}>Bằng những con số</h3>
      <div className="lb-stack">
        {tiles.map((tile, index) => (
          <div key={tile.label} className="lb-stat lb-slide-in" style={delay(500 + index * 220)}>
            <span className="lb-stat__icon">{tile.icon}</span>
            <strong><CountUp value={tile.value} delay={600 + index * 220} /></strong>
            <span>{tile.label}</span>
          </div>
        ))}
      </div>
      {card.topPercent && (
        <div className="lb-percent lb-rise" style={delay(1800)}>
          <span>Top <strong>{card.topPercent}%</strong> DJ chăm chỉ nhất văn phòng</span>
          <span className="lb-percent__track">
            <span className="lb-percent__fill" style={{ '--lb-fill': `${100 - card.topPercent + 1}%` }} />
          </span>
        </div>
      )}
    </div>
  );
};

const AnthemCard = ({ card, who }) => (
  <div className="lb-card lb-card--anthem">
    <div className="lb-spotlight lb-spotlight--pink" aria-hidden="true" />
    <Particles count={12} glyphs={['♪', '♫']} className="lb-particles--notes" />
    <p className="lb-kicker lb-rise">Bài tủ của {who}</p>
    <div className="lb-pop" style={delay(300)}>
      <RecordSleeve youtubeId={card.youtubeId} title={card.title} size={240} />
    </div>
    <h3 className="lb-headline lb-title-clamp lb-rise" style={delay(1100)}>{card.title}</h3>
    <p className="lb-big-stat lb-rise" style={delay(1400)}>
      Gửi <strong><CountUp value={card.times} delay={1500} /></strong> lần
    </p>
    <p className="lb-caption lb-rise" style={delay(1800)}>
      trong tổng số {formatNumber(card.distinctSongs)} bài khác nhau · {formatNumber(card.upvotes)} upvote
    </p>
  </div>
);

const SoulmateCard = ({ card, who }) => {
  const partner = card.mutual ? card.given : card.received || card.given;
  return (
    <div className="lb-card lb-card--soul">
      <Particles count={14} glyphs={['💗', '💞', '✨']} className="lb-particles--float" />
      <p className="lb-kicker lb-rise">Tri kỷ âm nhạc</p>
      <div className="lb-soul">
        <span className="lb-soul__left"><Person person={card.me} size={104} className="lb-person--stack" /></span>
        <span className="lb-soul__heart" aria-hidden="true">💞</span>
        <span className="lb-soul__right"><Person person={partner} size={104} className="lb-person--stack" /></span>
      </div>
      {card.mutual ? (
        <h3 className="lb-headline lb-rise" style={delay(1500)}>Hai người là fan cứng của nhau!</h3>
      ) : (
        <h3 className="lb-headline lb-rise" style={delay(1500)}>
          {card.received ? `${card.received.displayName} là fan cứng của ${who}` : `${who} là fan cứng của ${card.given.displayName}`}
        </h3>
      )}
      <div className="lb-soul__facts">
        {card.received && (
          <p className="lb-rise" style={delay(1800)}>
            💖 {card.received.displayName} đã upvote bài của {who} <strong>{card.received.count}</strong> lần
          </p>
        )}
        {card.given && (
          <p className="lb-rise" style={delay(2100)}>
            👍 {who} đã upvote bài của {card.given.displayName} <strong>{card.given.count}</strong> lần
          </p>
        )}
      </div>
    </div>
  );
};

const PcJourneyCard = ({ card, who }) => {
  const width = 320;
  const height = 150;
  const chart = sparkline(card.points, width, height, 24);
  // Nhãn sát mép thì neo về phía trong để không bị cắt.
  const anchor = (x) => (x < 50 ? 'start' : x > width - 50 ? 'end' : 'middle');
  return (
    <div className="lb-card lb-card--pc">
      <p className="lb-kicker lb-rise">Hành trình Polite Coin của {who}</p>
      <div className="lb-economy__total lb-pop" style={delay(200)}>
        <strong><CountUp value={card.finalBalance} delay={300} /></strong>
        <span>PC trong ví cuối năm</span>
      </div>
      <svg className="lb-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Biểu đồ số dư PC">
        <defs>
          <linearGradient id="lb-chart-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffd166" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ffd166" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path className="lb-chart__area" d={chart.area} fill="url(#lb-chart-fill)" />
        <path className="lb-chart__line" d={chart.line} pathLength="1" />
        {chart.high && (
          <g className="lb-chart__mark" style={delay(2300)}>
            <circle cx={chart.high.x} cy={chart.high.y} r="5" />
            <text x={chart.high.x} y={Math.max(12, chart.high.y - 10)} textAnchor={anchor(chart.high.x)}>
              Đỉnh {formatCompact(chart.high.value)}
            </text>
          </g>
        )}
        {chart.low && chart.low !== chart.high && (
          <g className="lb-chart__mark lb-chart__mark--low" style={delay(2500)}>
            <circle cx={chart.low.x} cy={chart.low.y} r="5" />
            <text x={chart.low.x} y={Math.min(height - 4, chart.low.y + 20)} textAnchor={anchor(chart.low.x)}>
              Đáy {formatCompact(chart.low.value)}
            </text>
          </g>
        )}
      </svg>
      <div className="lb-tiles lb-tiles--3">
        <div className="lb-tile lb-rise" style={delay(2600)}>
          <strong>+{formatCompact(card.totalIn)}</strong>
          <span>PC kiếm được</span>
        </div>
        <div className="lb-tile lb-rise" style={delay(2750)}>
          <strong>−{formatCompact(card.totalOut)}</strong>
          <span>PC đã chi</span>
        </div>
        {card.bestWin && (
          <div className="lb-tile lb-rise" style={delay(2900)}>
            <strong>+{formatCompact(card.bestWin.amount)}</strong>
            <span>ván lãi đậm nhất{card.bestWin.game ? ` · ${card.bestWin.game}` : ''}</span>
          </div>
        )}
      </div>
      <p className="lb-footnote">Số liệu tính từ {formatDayMonth(card.dataSince)}</p>
    </div>
  );
};

const ArchetypeCard = ({ card, year, who }) => {
  const visual = ARCHETYPE_VISUALS[card.archetype] || ARCHETYPE_VISUALS.listener;
  const cardRef = useRef(null);

  // Nghiêng thẻ theo con trỏ để lớp foil "bắt sáng".
  const onPointerMove = (event) => {
    const element = cardRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    element.style.setProperty('--lb-rx', `${(0.5 - y) * 16}deg`);
    element.style.setProperty('--lb-ry', `${(x - 0.5) * 18}deg`);
    element.style.setProperty('--lb-mx', `${x * 100}%`);
    element.style.setProperty('--lb-my', `${y * 100}%`);
  };

  return (
    <div className="lb-card lb-card--arch" style={{ '--lb-from': visual.from, '--lb-to': visual.to }}>
      <Particles count={16} glyphs={['✦', '✧', '⋆']} className="lb-particles--sparkle" />
      <p className="lb-kicker lb-rise">{who === 'bạn' ? 'Bạn là' : `${who} là`}</p>
      <div className="lb-tarot-wrap" onPointerMove={onPointerMove}>
        <div className="lb-tarot" ref={cardRef}>
          <div className="lb-tarot__face lb-tarot__face--back" aria-hidden="true">
            <span>✦</span>
          </div>
          <div className="lb-tarot__face lb-tarot__face--front">
            <span className="lb-tarot__year">{year}</span>
            <span className="lb-tarot__icon">{visual.icon}</span>
            <h3 className="lb-tarot__title">{card.title}</h3>
            <p className="lb-tarot__tagline">{card.tagline}</p>
            <ul className="lb-tarot__traits">
              {card.traits.map((trait) => <li key={trait}>{trait}</li>)}
            </ul>
            <span className="lb-tarot__foil" aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
};

const CARDS = {
  intro: IntroCard,
  top_songs: TopSongsCard,
  heatmap: HeatmapCard,
  dedication: DedicationCard,
  economy: EconomyCard,
  hall_of_fame: HallOfFameCard,
  outro: OutroCard,
  me_numbers: MyNumbersCard,
  me_anthem: AnthemCard,
  me_dedication: (props) => <DedicationCard {...props} personal />,
  me_soulmate: SoulmateCard,
  me_pc: PcJourneyCard,
  me_archetype: ArchetypeCard,
};

const LookbackCard = (props) => {
  const Component = CARDS[props.card?.key];
  return Component ? <Component {...props} /> : null;
};

export default LookbackCard;
