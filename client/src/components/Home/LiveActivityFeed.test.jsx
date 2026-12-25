import { describe, it, expect, vi } from 'vitest';
import { screen, act } from '@testing-library/react';
import LiveActivityFeed from './LiveActivityFeed';
import { getLookbackShares } from '../../services/api';

vi.mock('../../services/api', () => ({
  getChristmasState: vi.fn(() => Promise.resolve({ data: {} })),
  getLookbackShares: vi.fn(() => Promise.resolve({ data: { shares: [] } })),
  getRecentActivity: vi.fn(() => Promise.resolve({ data: { events: [] } })),
}));
import { renderWithProviders } from '../../test/testUtils';

describe('LiveActivityFeed', () => {
  it('shows empty state when session is inactive', () => {
    renderWithProviders(<LiveActivityFeed />);
    expect(screen.getByText(/Khi phiên phát nhạc bắt đầu/)).toBeInTheDocument();
  });

  it('renders incoming socket activity events', () => {
    const handlers = {};
    const socket = {
      on: vi.fn((event, handler) => {
        handlers[event] = handler;
      }),
      off: vi.fn(),
    };

    renderWithProviders(<LiveActivityFeed />, {
      playlistValue: {
        currentSession: { _id: 'session-1' },
        socket,
      },
    });

    act(() => {
      handlers.activity_event({
        id: 'evt-1',
        type: 'song_added',
        timestamp: '2026-06-09T10:00:00.000Z',
        username: 'alice',
        displayName: 'Alice Nguyễn',
        songTitle: 'New Song',
      });
    });

    expect(screen.getByRole('listitem')).toHaveTextContent('Alice Nguyễn đã thêm New Song');
    expect(screen.getByText('New Song').tagName).toBe('B');
  });

  it('hiện lượt mở quà Giáng sinh với nhãn hên xui và nút thả cảm xúc, kể cả khi chưa có phiên', () => {
    const handlers = {};
    const socket = { on: vi.fn((event, handler) => { handlers[event] = handler; }), off: vi.fn() };
    renderWithProviders(<LiveActivityFeed />, { playlistValue: { socket } });

    act(() => {
      handlers.activity_event({
        id: 'gift-g1', type: 'christmas_gift', timestamp: '2026-12-18T10:00:00.000Z',
        giftId: 'g1', userId: 'u2', displayName: 'Minh', tier: 'star', emoji: '⭐', label: 'Ngôi sao đỉnh thông', amount: 100,
      });
    });
    expect(screen.getByText(/JACKPOT ✨/)).toBeInTheDocument();
    expect(screen.getByText('+100 PC')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chúc mừng' })).toBeInTheDocument();

    act(() => {
      handlers.christmas_gift_reactions({ giftId: 'g1', reactions: [{ emoji: '😱', count: 3, userIds: [], names: ['A'] }] });
    });
    expect(screen.getByRole('button', { name: 'Hên dữ vậy (3)' })).toBeInTheDocument();
  });

  it('tải lại các thẻ Lookback đã chia sẻ dù chưa có phiên phát nhạc', async () => {
    getLookbackShares.mockResolvedValueOnce({
      data: {
        shares: [
          {
            id: 'share-1',
            year: 2026,
            userId: 'u1',
            displayName: 'Bình',
            cardKey: 'me_archetype',
            text: 'là "DJ Văn Phòng" của năm',
            card: { key: 'me_archetype' },
            createdAt: '2026-12-20T03:00:00.000Z',
          },
        ],
      },
    });

    renderWithProviders(<LiveActivityFeed />);

    expect(await screen.findByRole('listitem')).toHaveTextContent('Bình là DJ Văn Phòng của năm');
    expect(screen.getByRole('button', { name: /Xem thẻ Lookback 2026/ })).toBeInTheDocument();
  });
});
