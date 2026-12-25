import React, {
  useState,
  useEffect,
  useContext,
  useRef,
  useCallback,
} from 'react';
import ReactPlayer from 'react-player';
import { message } from 'antd';
import { PlaylistContext } from '../../contexts/PlaylistContext';
import {
  advanceSong,
  getCurrentSong,
  getStoredToken,
  generateTTS,
} from '../../services/api';
import {
  getYouTubePlayerErrorMessage,
  shouldAutoSkipYouTubeError,
} from '../../utils/youtubePlayer';
import useAmbientColor from '../../hooks/useAmbientColor';
import PoliteMark from '../Brand/PoliteMark';
import PlayerDeck from '../Admin/PlayerDeck';
import { usePlayerShortcuts, usePlayerVolume } from '../Admin/playerSettings';

const TTS_LOG_PREFIX = '[MusicPlayer][TTS]';
const TTS_WAIT_TIMEOUT_MS = Number(import.meta.env.VITE_TTS_WAIT_TIMEOUT_MS || 90000);
const TTS_DEFAULT_RETRY_MS = 500;
const REPORT_INTERVAL_MS = 2000;

const YOUTUBE_CONFIG = {
  youtube: {
    playerVars: {
      playsinline: 1,
      background: 1,
      disablekb: 1,
      autoplay: 0,
      origin: window.location.origin,
      enablejsapi: 1,
      hl: 'vi',
      cc_lang_pref: 'vi',
      modestbranding: 1,
      rel: 0,
    },
  },
};

const waitForTTSRetry = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    const cleanup = () => {
      signal?.removeEventListener('abort', abort);
    };
    const timeoutId = window.setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    const abort = () => {
      window.clearTimeout(timeoutId);
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };

    signal?.addEventListener('abort', abort, { once: true });
  });

const isCanceledError = (error) =>
  error?.name === 'AbortError' ||
  error?.name === 'CanceledError' ||
  error?.code === 'ERR_CANCELED';

/**
 * Trình phát của máy admin: nguồn âm thanh thật của văn phòng (YouTube + giọng đọc AI).
 * Phải luôn được mount khi ở bảng điều khiển; `mini` chỉ đổi cách bày.
 *
 * - mini: thu về thanh dưới đáy.
 * - voiceDown: máy chủ giọng đọc đang mất kết nối (từ getTTSHealth).
 * - onReport({ songId, position, duration, playing, speaking }): gọi cùng nhịp với socket.
 */
const MusicPlayer = ({ mini = false, voiceDown = false, onReport }) => {
  const { playlist, refreshPlaylist, currentSession, currentSong: sharedSong, socket } =
    useContext(PlaylistContext);
  const [currentSong, setCurrentSong] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [ttsPreparing, setTtsPreparing] = useState(false);
  const [nextLoading, setNextLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // 'idle' | 'ready' | 'done' | 'error' — chỉ để hiển thị, luồng phát vẫn dựa vào ref bên dưới
  const [voiceState, setVoiceState] = useState('idle');
  // Gắn songId để số giây của bài cũ không bị báo nhầm cho bài mới
  const [progress, setProgress] = useState({ songId: null, position: 0, duration: 0 });
  const [booted, setBooted] = useState(false);
  const volume = usePlayerVolume();
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const playerRef = useRef(null);
  const wasPlayingRef = useRef(false);
  const wasMessageSpokenRef = useRef(false);
  const ttsRef = useRef(null);
  const ttsAudioUrlCacheRef = useRef(new Map());
  const currentSongRef = useRef(null);
  const advancingSongIdRef = useRef(null);
  const playerErrorHandledSongIdRef = useRef(null);

  useEffect(() => {
    currentSongRef.current = currentSong;
  }, [currentSong]);

  const getFullAudioUrl = useCallback((audioUrl) => {
    if (!audioUrl) return null;
    if (/^https?:\/\//i.test(audioUrl)) return audioUrl;

    const apiUrl = import.meta.env.VITE_API_URL || '';
    return `${apiUrl}${audioUrl}`;
  }, []);

  const getVieneuAudioUrl = useCallback(
    async (songId, signal) => {
      const cachedAudioUrl = ttsAudioUrlCacheRef.current.get(songId);
      if (cachedAudioUrl) return cachedAudioUrl;

      const startedAt = Date.now();

      while (Date.now() - startedAt < TTS_WAIT_TIMEOUT_MS) {
        const response = await generateTTS(songId, { signal });
        const { audioUrl, pending, retryAfterMs, fallback, fallbackReason } = response.data;

        if (audioUrl) {
          const fullAudioUrl = getFullAudioUrl(audioUrl);
          ttsAudioUrlCacheRef.current.set(songId, fullAudioUrl);
          return fullAudioUrl;
        }

        if (pending) {
          const retryMs = Math.min(
            Math.max(Number(retryAfterMs) || TTS_DEFAULT_RETRY_MS, 500),
            5000
          );
          await waitForTTSRetry(retryMs, signal);
          continue;
        }

        if (fallback || !audioUrl) {
          throw new Error(fallbackReason || 'VieNeu-TTS unavailable');
        }
      }

      throw new Error('VieNeu-TTS generation timed out');
    },
    [getFullAudioUrl]
  );

  // Fetch current song
  const fetchCurrentSong = async () => {
    try {
      const response = await getCurrentSong();
      setCurrentSong(response.data.currentSong);
      await refreshPlaylist();
      return response.data.currentSong;
    } catch (error) {
      console.error('Error fetching current song:', error);
      return null;
    }
  };

  useEffect(() => {
    fetchCurrentSong().finally(() => setBooted(true));
    return () => {
      ttsRef.current?.cancel(false);
    };
  }, []);

  // ======== VieNeu-TTS (AI voice) ========
  const playVieneuTTS = useCallback(
    (songId) => {
      return new Promise((resolve, reject) => {
        const controller = new AbortController();
        const ttsState = {
          audio: null,
          controller,
          done: false,
          cancel: null,
        };

        const finishTTS = (completed = true) => {
          if (ttsState.done) return;

          ttsState.done = true;
          ttsState.controller.abort();

          if (ttsState.audio) {
            ttsState.audio.pause();
            ttsState.audio.src = '';
            ttsState.audio.load();
          }

          if (ttsRef.current === ttsState) {
            ttsRef.current = null;
          }

          setSpeaking(false);
          resolve(completed);
        };

        ttsState.cancel = (completed = false) => finishTTS(completed);

        ttsRef.current?.cancel(false);
        ttsRef.current = ttsState;

        const run = async () => {
          try {
            const fullAudioUrl = await getVieneuAudioUrl(songId, controller.signal);
            if (ttsState.done) return;

            const audio = new Audio(fullAudioUrl);
            audio.volume = volumeRef.current.level;
            audio.muted = volumeRef.current.muted;
            ttsState.audio = audio;

            audio.onended = () => finishTTS(true);

            audio.onerror = (err) => {
              if (ttsState.done) return;
              console.error(`${TTS_LOG_PREFIX} AI audio playback error:`, err);
              if (ttsRef.current === ttsState) {
                ttsRef.current = null;
              }
              reject(new Error('Audio playback failed'));
            };

            audio.play().catch((err) => {
              if (ttsState.done) return;
              console.error(`${TTS_LOG_PREFIX} AI audio play() rejected:`, err);
              if (ttsRef.current === ttsState) {
                ttsRef.current = null;
              }
              reject(err);
            });
          } catch (error) {
            if (ttsState.done) return;
            if (isCanceledError(error)) {
              finishTTS(false);
              return;
            }
            console.error(`${TTS_LOG_PREFIX} VieNeu-TTS API error:`, error);
            if (ttsRef.current === ttsState) {
              ttsRef.current = null;
            }
            reject(error);
          }
        };

        run().catch(reject);
      });
    },
    [getVieneuAudioUrl]
  );

  useEffect(() => {
    setVoiceState('idle');
    if (!currentSong?._id || !currentSong.message || wasMessageSpokenRef.current) {
      setTtsPreparing(false);
      return;
    }

    const controller = new AbortController();
    const cachedAudioUrl = ttsAudioUrlCacheRef.current.get(currentSong._id);

    if (cachedAudioUrl) {
      setTtsPreparing(false);
      setVoiceState('ready');
      return;
    }

    setTtsPreparing(true);

    getVieneuAudioUrl(currentSong._id, controller.signal)
      .then((audioUrl) => {
        const audio = new Audio(audioUrl);
        audio.preload = 'auto';
        audio.load();
        setTtsPreparing(false);
        setVoiceState((state) => (state === 'idle' ? 'ready' : state));
      })
      .catch((error) => {
        if (isCanceledError(error)) return;
        console.warn(`${TTS_LOG_PREFIX} preload failed`, error.message);
        setTtsPreparing(false);
        setVoiceState((state) => (state === 'idle' ? 'error' : state));
      });

    return () => {
      controller.abort();
      setTtsPreparing(false);
    };
  }, [currentSong?._id, currentSong?.message, getVieneuAudioUrl]);

  // Preload NEXT song in the background for 0ms latency
  useEffect(() => {
    const nextSong = playlist?.[0];
    if (!nextSong?._id || !nextSong.message) return;

    const controller = new AbortController();
    const cachedAudioUrl = ttsAudioUrlCacheRef.current.get(nextSong._id);

    if (!cachedAudioUrl) {
      getVieneuAudioUrl(nextSong._id, controller.signal)
        .then((audioUrl) => {
          const audio = new Audio(audioUrl);
          audio.preload = 'auto';
          audio.load();
        })
        .catch((error) => {
          if (isCanceledError(error)) return;
          console.warn(`${TTS_LOG_PREFIX} next song preload failed`, error.message);
        });
    }

    return () => controller.abort();
  }, [playlist, getVieneuAudioUrl]);

  // ======== Main playSpeech: VieNeu-TTS only for playlist songs ========
  const playSpeech = useCallback(
    async (text, title, username, songId) => {
      if (!text) return true;

      // Try VieNeu-TTS (AI voice) first
      if (songId) {
        try {
          setSpeaking(true);
          const completed = await playVieneuTTS(songId);
          if (completed) {
            wasMessageSpokenRef.current = true;
            setVoiceState('done');
          }
          setSpeaking(false);
          return completed;
        } catch (err) {
          console.warn(`${TTS_LOG_PREFIX} VieNeu-TTS failed, skipping speech and continuing music:`, err.message);
          setSpeaking(false);
          setVoiceState('error');
          wasMessageSpokenRef.current = true;
          message.warning('Chưa phát được lời nhắn AI, sẽ phát nhạc luôn');
          return true;
        }
      }

      console.warn(`${TTS_LOG_PREFIX} missing song id, skipping speech and continuing music`);
      wasMessageSpokenRef.current = true;
      return true;
    },
    [playVieneuTTS]
  );

  const handlePlay = useCallback(async () => {
    if (!currentSong) {
      message.error('Không có bài hát nào trong playlist');
      return;
    }

    if (currentSong.message && !wasMessageSpokenRef.current && ttsPreparing) {
      message.info('Đang chuẩn bị giọng AI, vui lòng đợi một chút');
      return;
    }

    try {
      if (currentSong.message && !wasMessageSpokenRef.current && !speaking) {
        setSpeaking(true);
        try {
          const speechCompleted = await playSpeech(
            currentSong.message,
            currentSong.title,
            currentSong.addedBy?.displayName || currentSong.addedBy?.username,
            currentSong._id
          );
          setSpeaking(false);

          if (!speechCompleted) return;
        } catch (error) {
          console.error(`${TTS_LOG_PREFIX} playSpeech threw`, error);
          setSpeaking(false);
          return;
        }
      }

      // Đảm bảo player đã sẵn sàng với timeout
      if (playerRef.current) {
        const internalPlayer = playerRef.current.getInternalPlayer();

        // Kiểm tra xem player đã thực sự sẵn sàng chưa
        if (internalPlayer && typeof internalPlayer.playVideo === 'function') {
          wasPlayingRef.current = true;
          // Thêm timeout nhỏ trước khi phát
          setTimeout(() => {
            setPlaying(true);
          }, 100);
        } else {
          // Đợi player hoàn toàn sẵn sàng
          setTimeout(() => {
            if (playerRef.current) {
              wasPlayingRef.current = true;
              setPlaying(true);
            }
          }, 1000);
        }
      } else {
        console.warn('Player not ready');
        message.warning('Đang tải player, vui lòng thử lại');
      }
    } catch (error) {
      setPlaying(false);
      console.error('Error playing:', error);
      message.error('Có lỗi xảy ra khi phát bài hát');
    }
  }, [currentSong, speaking, ttsPreparing, playSpeech]);

  const handlePause = () => {
    setPlaying(false);
    ttsRef.current?.cancel(false);
  };

  const handleSkipMessage = () => {
    if (speaking) {
      ttsRef.current?.cancel(true);
      setSpeaking(false);
      setVoiceState('done');
      wasMessageSpokenRef.current = true;
      setPlaying(true);
    }
  };

  const handleNext = async (reason = 'manual') => {
    // Callback onEnded có thể đến ngay trong cùng tick player vừa render, trước
    // effect đồng bộ ref chạy xong; state hiện tại là fallback an toàn.
    const song = currentSong || currentSongRef.current;
    if (!song?._id || advancingSongIdRef.current === song._id) return;

    advancingSongIdRef.current = song._id;
    setNextLoading(true);
    // Pause bài cũ trước khi bật cờ auto-play. Nếu bật cờ sớm, render do
    // setPlaying(false) có thể khiến effect phía dưới phát lại chính bài cũ và
    // tiêu thụ cờ trước khi response bài mới về.
    handlePause();

    try {
      const { data } = await advanceSong(song._id);
      const nextSong = data.currentSong || null;
      const nextSongId = nextSong?._id || null;
      const currentRefId = currentSongRef.current?._id || null;
      const alreadyAppliedBySocket = currentRefId !== song._id && currentRefId === nextSongId;

      if (!alreadyAppliedBySocket) {
        wasMessageSpokenRef.current = false;
        playerErrorHandledSongIdRef.current = null;
        wasPlayingRef.current = Boolean(nextSong);
        currentSongRef.current = nextSong;
        setCurrentSong(nextSong);
      }
      await refreshPlaylist();

      if (reason === 'manual') {
        message.success('Đã chuyển sang bài tiếp theo');
      }
      if (!data.currentSong) message.info('Đã hết playlist');
    } catch (error) {
      // Một tab admin khác hoặc luồng PC vote-next có thể đã chuyển bài trước.
      // Đồng bộ lại thay vì hiển thị lỗi và để player mắc kẹt ở bài cũ.
      if (error.response?.status === 409) {
        wasPlayingRef.current = true;
        const nextSong = await fetchCurrentSong();
        if (!nextSong) wasPlayingRef.current = false;
      } else {
        wasPlayingRef.current = false;
        console.error('Error handling song completion:', error);
        message.error('Không thể chuyển sang bài tiếp theo');
      }
    } finally {
      if (advancingSongIdRef.current === song._id) {
        advancingSongIdRef.current = null;
      }
      setNextLoading(false);
    }
  };

  const handleEnded = () => {
    handleNext('ended');
  };

  const handlePlayerError = (error) => {
    console.error('Player error:', error);

    if (!shouldAutoSkipYouTubeError(error)) {
      message.error(getYouTubePlayerErrorMessage(error));
      return;
    }

    const songId = currentSong?._id || currentSongRef.current?._id;
    if (!songId || playerErrorHandledSongIdRef.current === songId) return;

    playerErrorHandledSongIdRef.current = songId;
    message.warning(getYouTubePlayerErrorMessage(error));
    handleNext('player_error');
  };

  // Auto-next do cộng đồng đạt 100 PCs. Event mang songId cũ để nhiều tab admin
  // không vô tình áp kết quả của một bài lên bài khác.
  useEffect(() => {
    if (!socket) return undefined;

    const handlePlaybackAdvanced = ({ previousSongId, currentSong: nextSong }) => {
      if ((currentSongRef.current?._id || null) !== (previousSongId || null)) return;

      ttsRef.current?.cancel(false);
      setSpeaking(false);
      setTtsPreparing(false);
      setPlaying(false);
      wasMessageSpokenRef.current = false;
      wasPlayingRef.current = Boolean(nextSong);
      currentSongRef.current = nextSong || null;
      setCurrentSong(nextSong || null);
    };

    socket.on('song_playback_advanced', handlePlaybackAdvanced);
    return () => socket.off('song_playback_advanced', handlePlaybackAdvanced);
  }, [socket]);

  useEffect(() => {
    if (currentSong && wasPlayingRef.current) {
      handlePlay();
      refreshPlaylist();
      wasPlayingRef.current = false;
    }
  }, [currentSong, handlePlay]);

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      const nextSong = await fetchCurrentSong();
      if (nextSong) {
        message.success('Đã làm mới thông tin bài hát');
      } else {
        message.info('Không có bài hát nào trong playlist');
      }
    } catch (error) {
      console.error('Error refreshing current song:', error);
      message.error('Có lỗi xảy ra khi làm mới');
    } finally {
      setRefreshing(false);
    }
  };

  // Đóng phiên thì dừng hẳn và bỏ bài cũ, để phiên mở sau không phát lại bài của phiên trước.
  const sessionId = currentSession?._id || null;
  const lastSessionIdRef = useRef(sessionId);
  useEffect(() => {
    if (lastSessionIdRef.current === sessionId) return;
    const closed = Boolean(lastSessionIdRef.current);
    lastSessionIdRef.current = sessionId;
    if (!closed) return;
    handlePause();
    wasMessageSpokenRef.current = false;
    wasPlayingRef.current = false;
    currentSongRef.current = null;
    setCurrentSong(null);
  }, [sessionId]);

  // Bàn phát đang trống mà có người order: nạp bài đó lên, chờ admin bấm phát.
  const sharedSongId = sharedSong?._id || null;
  const queueLength = playlist?.length || 0;
  useEffect(() => {
    if (!booted || !sessionId || currentSongRef.current || advancingSongIdRef.current) return;
    if (!sharedSongId && queueLength === 0) return;
    getCurrentSong()
      .then(({ data }) => {
        if (!currentSongRef.current) setCurrentSong(data.currentSong || null);
      })
      .catch((error) => console.error('Error loading queued song:', error));
  }, [booted, sessionId, sharedSongId, queueLength]);

  const songId = currentSong?._id || null;
  const musicOn = playing && !speaking;
  const measured = progress.songId === songId;
  const position = measured ? progress.position : 0;
  const duration = (measured && progress.duration) || currentSong?.duration || 0;
  const updateProgress = (patch) =>
    setProgress((prev) => ({
      ...(prev.songId === songId ? prev : { position: 0, duration: 0 }),
      songId,
      ...patch,
    }));

  // Tiếng nhạc và giọng đọc cùng theo một thanh âm lượng.
  useEffect(() => {
    const audio = ttsRef.current?.audio;
    if (!audio) return;
    audio.volume = volume.level;
    audio.muted = volume.muted;
  }, [volume.level, volume.muted]);

  // Báo tiến độ cho cả văn phòng: ngay khi trạng thái đổi và mỗi 2 giây khi đang phát.
  const reportRef = useRef(null);
  reportRef.current = (override) => {
    if (!songId) return;
    const report = { songId, position, duration, playing: musicOn, speaking, ...override };
    onReport?.(report);
    socket?.emit('player:progress', { token: getStoredToken(), ...report });
  };

  useEffect(() => {
    reportRef.current();
    if (!musicOn) return undefined;
    const timer = setInterval(() => reportRef.current(), REPORT_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [songId, musicOn, speaking, duration, socket]);

  useEffect(() => () => reportRef.current({ playing: false, speaking: false }), []);

  const handleSeek = (seconds) => {
    playerRef.current?.seekTo?.(seconds, 'seconds');
    updateProgress({ position: seconds });
    reportRef.current({ position: seconds });
  };

  const handleToggle = () => {
    if (playing || speaking) handlePause();
    else if (currentSong) handlePlay();
  };

  usePlayerShortcuts({
    toggle: currentSession && currentSong ? handleToggle : undefined,
    next: currentSession && currentSong ? () => handleNext('manual') : undefined,
    mute: volume.toggleMute,
    skip: handleSkipMessage,
  });

  const ambient = useAmbientColor(currentSong?.youtubeId);

  if (!currentSession) return null;

  if (!currentSong) {
    if (mini) return null;
    if (!booted) return <section className='ad-deck ad-deck--empty' aria-label='Bàn phát' aria-busy='true'>Đang tải bàn phát…</section>;
    return (
      <section className='ad-deck ad-deck--empty' aria-label='Bàn phát'>
        <PoliteMark size={64} />
        <div>
          <h2>Chưa có bài nào để phát</h2>
          <p>Bài đầu tiên được order sẽ hiện ở đây, bạn chỉ cần bấm Phát.</p>
        </div>
        <button type='button' className='mq-btn' onClick={handleRefresh} disabled={refreshing}>
          {refreshing ? 'Đang kiểm tra…' : 'Kiểm tra lại'}
        </button>
      </section>
    );
  }

  let voice = 'ready';
  if (voiceState === 'done') voice = 'done';
  else if (ttsPreparing) voice = 'preparing';
  else if (speaking) voice = 'speaking';
  else if (voiceState === 'error' || (voiceDown && voiceState !== 'ready')) voice = 'error';

  return (
    <PlayerDeck
      mini={mini}
      song={currentSong}
      style={ambient}
      playing={playing}
      speaking={speaking}
      voice={voice}
      position={position}
      duration={duration}
      nextLoading={nextLoading}
      volume={volume}
      onToggle={handleToggle}
      onNext={() => handleNext('manual')}
      onSkipMessage={handleSkipMessage}
      onSeek={handleSeek}
      video={
        <ReactPlayer
          key={currentSong._id}
          ref={playerRef}
          url={currentSong.youtubeUrl}
          playing={musicOn}
          volume={volume.level}
          muted={volume.muted}
          controls={false}
          width='100%'
          height='100%'
          progressInterval={500}
          onProgress={({ playedSeconds }) => updateProgress({ position: playedSeconds })}
          onDuration={(seconds) => updateProgress({ duration: seconds || 0 })}
          onEnded={handleEnded}
          onError={handlePlayerError}
          playsinline
          config={YOUTUBE_CONFIG}
        />
      }
    />
  );
};

export default MusicPlayer;
