import { describe, expect, it } from 'vitest'
import { buildSchedule, formatDuration, getBidTargets, positionForNewSong, totalSeconds } from './queue'
import { cleanTitle, parseYouTubeId } from './youtubeLink'

const songs = [{ _id: 'a', rankScore: 16, duration: 200 }, { _id: 'b', rankScore: 7, duration: 100 }, { _id: 'c', rankScore: 5 }]

describe('hàng chờ', () => {
  it('giờ phát dự kiến cộng dồn từ phần còn lại của bài đang phát', () => {
    const plan = buildSchedule(songs, { now: 0, currentRemaining: 60 })
    expect([+new Date(plan.a), +new Date(plan.b), +new Date(plan.c)]).toEqual([60_000, 260_000, 360_000])
    expect(totalSeconds(songs)).toBe(200 + 100 + 240)
  })

  it('mốc bid là số PC ít nhất để vượt lên thật sự', () => {
    const targets = getBidTargets(songs, 'c')
    expect(targets.at(-1).rank).toBe(1)
    targets.forEach(({ rank, amount }) => {
      const after = 5 + amount
      expect(songs.filter((song) => song._id !== 'c' && song.rankScore >= after).length).toBeLessThan(rank)
    })
    expect(getBidTargets(songs, 'a')).toEqual([])
  })

  it('vị trí của bài mới', () => {
    expect(positionForNewSong(songs, 0)).toBe(4)
    expect(positionForNewSong([{ _id: 'x', rankScore: -2 }], 0)).toBe(1)
  })

  it('định dạng thời lượng', () => {
    expect(formatDuration(65)).toBe('1:05')
    expect(formatDuration(3725)).toBe('1:02:05')
  })
})

describe('link YouTube', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3', 'dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ?si=x', 'dQw4w9WgXcQ'],
    ['https://music.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['lạc trôi', null],
    ['https://evil.com/watch?v=dQw4w9WgXcQ', null],
  ])('%s', (value, id) => expect(parseYouTubeId(value) || null).toBe(id))

  it('bỏ phần đuôi rác của tên bài', () => {
    expect(cleanTitle('SƠN TÙNG M-TP | HÃY TRAO CHO ANH ft. Snoop Dogg | Official MV')).toBe('SƠN TÙNG M-TP | HÃY TRAO CHO ANH ft. Snoop Dogg')
  })
})
