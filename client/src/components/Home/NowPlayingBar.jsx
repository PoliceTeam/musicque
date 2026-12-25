import React, { useContext } from 'react';
import { PlaylistContext } from '../../contexts/PlaylistContext';
import usePlayback from '../../hooks/usePlayback';
import { cleanTitle } from '../../utils/youtubeLink';
import { formatDuration } from '../../utils/queue';
import SongArt from '../Brand/SongArt';
import SkipNextButton from './SkipNextButton';
import './now-playing.css';

/** Thanh phát thu gọn dưới đáy: chỉ trượt lên khi sân khấu đã cuộn khỏi màn hình (visible). */
const NowPlayingBar = ({ visible = true, onBackToStage }) => {
  const { currentSong, currentSession, skipState, contributeToSkip, socket } = useContext(PlaylistContext);
  const playback = usePlayback(socket, currentSong?._id);

  if (!currentSession || !currentSong) return null;

  const addedBy = currentSong.addedBy?.displayName || currentSong.addedBy?.username || 'Ẩn danh';
  const hasProgress = playback.duration > 0;

  return (
    <div data-testid="now-playing-bar" className={`mq-player${visible ? ' is-visible' : ''}`} inert={visible ? undefined : ''}>
      {hasProgress && (
        <span className="mq-player__line" aria-hidden="true">
          <span style={{ transform: `scaleX(${Math.min(1, playback.position / playback.duration)})` }} />
        </span>
      )}
      <button type="button" className="mq-player__song" onClick={onBackToStage} title="Về sân khấu">
        <SongArt youtubeId={currentSong.youtubeId} className="mq-player__art" />
        <span className="mq-player__meta">
          <span className="mq-player__title">{cleanTitle(currentSong.title)}</span>
          <span className="mq-player__sub">
            <span>Đang phát</span> · <span>{addedBy}</span>
          </span>
        </span>
      </button>
      {hasProgress && (
        <span className="mq-player__time">{formatDuration(playback.position)} / {formatDuration(playback.duration)}</span>
      )}
      <SkipNextButton songId={currentSong._id} skipState={skipState} onContribute={contributeToSkip} />
    </div>
  );
};

export default NowPlayingBar;
