import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import LookbackBanner from './LookbackBanner';
import LookbackStory from './LookbackStory';
import { renderWithProviders } from '../../test/testUtils';
import { generateTTS, getLookbackSystem } from '../../services/api';

vi.mock('../../services/api', () => ({
  generateTTS: vi.fn(),
  getLookbackSystem: vi.fn(),
  getLookbackMine: vi.fn(),
  shareLookbackCard: vi.fn(),
  unshareLookbackCard: vi.fn(),
}));
vi.mock('../../utils/lookback', async (original) => ({ ...(await original()), isLookbackSeason: () => true }));

const outro = { key: 'outro', count: 1, people: [{ userId: 'a', displayName: 'An', avatarId: 'cat' }] };
const letter = { key: 'dedication', songId: 's1', title: 'Bài X', message: 'Chào', upvotes: 2, author: outro.people[0] };
const numbers = { key: 'me_numbers', songsAdded: 1, songsPlayed: 1, upvotesReceived: 0, votesCast: 0, messages: 0 };

// Bấm thật gồm cả pointerdown/up, đúng chuỗi sự kiện từng làm story nhảy thẻ.
const press = (element) => {
  fireEvent.pointerDown(element, { button: 0 });
  fireEvent.pointerUp(element, { button: 0 });
  fireEvent.click(element);
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  generateTTS.mockResolvedValue({ data: { audioUrl: null } });
});

it('khách bấm "Xem Lookback của bạn" ở thẻ cuối: story đóng và mở form đăng nhập', async () => {
  getLookbackSystem.mockResolvedValue({ data: { year: 2026, cards: [outro] } });
  const requireAuth = vi.fn(() => false);
  renderWithProviders(<LookbackBanner />, { authValue: { requireAuth } });
  fireEvent.click(await screen.findByRole('listitem'));
  press(await screen.findByRole('button', { name: /Xem Lookback của bạn/ }));
  expect(requireAuth).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('nút "Nghe lại" không chuyển thẻ; khi đang đọc hoạt cảnh vẫn chạy', async () => {
  const listeners = {};
  const audio = {
    paused: true,
    play: vi.fn(async () => { audio.paused = false; listeners.play(); }),
    pause: vi.fn(() => { audio.paused = true; listeners.pause?.(); }),
    addEventListener: (type, fn) => { listeners[type] = fn; },
    removeEventListener: () => {},
  };
  vi.stubGlobal('Audio', function FakeAudio() { return audio; });
  generateTTS.mockResolvedValue({ data: { audioUrl: '/a.mp3' } });

  renderWithProviders(<LookbackStory year={2026} cards={[letter, outro]} onClose={vi.fn()} />);
  const replay = await screen.findByRole('button', { name: /Nghe lại/ });
  await act(async () => press(replay));

  expect(audio.play).toHaveBeenCalled();
  expect(screen.getByText('Đang đọc…')).toBeInTheDocument();
  expect(document.querySelector('.lb-story__frame')).not.toHaveClass('is-paused');

  // Phím cách dừng cả giọng đọc, bấm lần nữa thì đọc tiếp
  fireEvent.keyDown(document.body, { key: ' ' });
  expect(audio.pause).toHaveBeenCalledTimes(1);
  expect(document.querySelector('.lb-story__frame')).toHaveClass('is-paused');
  await act(async () => fireEvent.keyDown(document.body, { key: ' ' }));
  expect(audio.play).toHaveBeenCalledTimes(2);
});

it('chia sẻ rồi gỡ khỏi feed', async () => {
  const onShare = vi.fn(async () => true);
  const onUnshare = vi.fn(async () => true);
  renderWithProviders(
    <LookbackStory mode="personal" year={2026} cards={[numbers]} onShare={onShare} onUnshare={onUnshare} onClose={vi.fn()} />,
  );
  fireEvent.click(screen.getByRole('button', { name: /Chia sẻ lên feed/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Gỡ khỏi feed/ }));
  expect(await screen.findByRole('button', { name: /Chia sẻ lên feed/ })).toBeInTheDocument();
  expect(onShare).toHaveBeenCalledWith('me_numbers');
  expect(onUnshare).toHaveBeenCalledWith('me_numbers');
});
