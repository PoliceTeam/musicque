import { describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import PlaylistView from './PlaylistView';
import { renderWithProviders } from '../../test/testUtils';

describe('PlaylistView', () => {
  it('hàng chờ trống thì nói rõ việc cần làm', () => {
    renderWithProviders(
      <MemoryRouter>
        <PlaylistView />
      </MemoryRouter>,
    );

    expect(screen.getByText('Hàng chờ')).toBeInTheDocument();
    expect(screen.getByText('Hàng chờ đang trống')).toBeInTheDocument();
    expect(screen.getByText('Có phiên nhạc là hàng chờ mở ngay ở đây.')).toBeInTheDocument();
  });

  it('hiện bài, người thêm và nút vote', () => {
    renderWithProviders(
      <MemoryRouter>
        <PlaylistView />
      </MemoryRouter>,
      {
        authValue: { isAuthenticated: true, username: 'alice', displayName: 'Alice' },
        playlistValue: {
          playlist: [
            {
              _id: 'song-1',
              title: 'Test Track',
              youtubeId: 'abc123',
              addedBy: { username: 'bob', displayName: 'Bob' },
              votes: [],
              voteScore: 0,
            },
          ],
        },
      },
    );

    expect(screen.getByText('Test Track')).toBeInTheDocument();
    expect(screen.getByText('Bob')).toBeInTheDocument();
    expect(screen.getByTestId('vote-control')).toBeInTheDocument();
  });

  const songs = Array.from({ length: 14 }, (_, i) => ({
    _id: `song-${i + 1}`,
    title: `Bài số ${i + 1}`,
    youtubeId: `video-${i + 1}`,
    duration: 200,
    message: i === 0 ? 'Tặng cả nhà' : '',
    addedBy: { _id: i === 12 ? 'user-1' : 'user-2', username: i === 12 ? 'alice' : 'bob', displayName: i === 12 ? 'Alice' : 'Bob' },
    votes: [],
    voteScore: 14 - i,
    rankScore: 14 - i,
  }));
  const session = { currentSession: { _id: 's1' }, playlist: songs };
  const alice = { user: { _id: 'user-1' }, isAuthenticated: true, balance: 50, requireAuth: () => true };

  it('thu gọn hàng chờ dài nhưng vẫn ghim bài của mình, bấm để xem đủ', async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(<PlaylistView />, { authValue: alice, playlistValue: session });

    expect(container.querySelectorAll('.mq-row').length).toBeLessThan(14);
    const mine = screen.getByText('Bài số 13').closest('.mq-row');
    expect(mine).toHaveClass('is-mine');
    expect(within(mine).getByText('13')).toBeInTheDocument();
    expect(screen.queryByText('Bài số 12')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Xem cả 14 bài' }));
    expect(container.querySelectorAll('.mq-row')).toHaveLength(14);
  });

  it('gửi đúng loại vote; khách thì mở đăng nhập', async () => {
    const user = userEvent.setup();
    const voteSong = vi.fn();
    const requireAuth = vi.fn(() => false);
    const first = renderWithProviders(<PlaylistView />, { authValue: alice, playlistValue: { ...session, voteSong } });
    await user.click(screen.getAllByRole('button', { name: 'Vote lên' })[0]);
    await user.click(screen.getAllByRole('button', { name: 'Vote xuống' })[1]);
    expect(voteSong.mock.calls).toEqual([['song-1', 'up'], ['song-2', 'down']]);
    first.unmount();

    renderWithProviders(<PlaylistView />, { authValue: { requireAuth }, playlistValue: { ...session, voteSong } });
    await user.click(screen.getAllByRole('button', { name: 'Vote lên' })[0]);
    expect(requireAuth).toHaveBeenCalled();
    expect(voteSong).toHaveBeenCalledTimes(2);
  });
});
