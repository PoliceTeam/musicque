const test = require('node:test')
const assert = require('node:assert/strict')

const Session = require('../models/session.model')
const Song = require('../models/song.model')
const SongLibrary = require('../models/songLibrary.model')
const library = require('../services/songLibrary.service')

const matches = (filter, title, channel = '') =>
  filter.$and.every(({ searchKey }) => searchKey.test(library.normalizeSearch(`${title} ${channel}`)))

test('chuẩn hoá: bỏ dấu, đ thành d, bỏ dấu câu, gộp khoảng trắng', () => {
  assert.equal(library.normalizeSearch('  Đừng Làm   Trái Tim Anh Đau '), 'dung lam trai tim anh dau')
  assert.equal(library.normalizeSearch('SƠN TÙNG M-TP | Official MV'), 'son tung mtp official mv')
  assert.equal(library.normalizeSearch('ROSÉ & Bruno Mars - APT.'), 'rose bruno mars apt')
  // Dấu tổ hợp (macOS gõ/dán ra NFD) phải cho cùng kết quả với chữ dựng sẵn.
  assert.equal(library.normalizeSearch('Hà Nội'.normalize('NFD')), library.normalizeSearch('Hà Nội'))
  assert.equal(library.normalizeSearch('아파트'), '아파트')
  assert.equal(library.normalizeSearch(undefined), '')
})

test('tìm: mọi từ đều phải khớp, có dấu hay không dấu, theo cả tên bài lẫn kênh', () => {
  const title = 'SƠN TÙNG M-TP | CHÚNG TA CỦA TƯƠNG LAI'
  assert.ok(matches(library.buildFilter('sơn tùng tương lai'), title))
  assert.ok(matches(library.buildFilter('son tung mtp'), title))
  assert.ok(matches(library.buildFilter('tuong SON'), title))
  assert.ok(matches(library.buildFilter('mtp ent'), title, 'Sơn Tùng M-TP Entertainment'))
  assert.equal(matches(library.buildFilter('son tung hien tai'), title), false)
})

test('tìm: ký tự regex không được chạy như regex, từ khoá rỗng trả mọi bài', () => {
  assert.deepEqual(library.buildFilter(''), {})
  assert.deepEqual(library.buildFilter('   '), {})
  assert.deepEqual(library.buildFilter(['a', 'b']), {})
  for (const q of ['.*', '(', '[-', '\\', '???']) assert.equal(library.buildFilter(q), null)
  assert.equal(matches(library.buildFilter('a.*d'), 'anh dau'), false)
  assert.equal(library.buildFilter('a '.repeat(500)).$and.length, 50)
})

test('limit mặc định 8, tối đa 20', () => {
  assert.equal(library.clampLimit(undefined), 8)
  assert.equal(library.clampLimit('abc'), 8)
  assert.equal(library.clampLimit('-3'), 8)
  assert.equal(library.clampLimit('12'), 12)
  assert.equal(library.clampLimit(500), 20)
})

test('inQueue chỉ tính bài chưa phát xong của phiên đang mở', async (t) => {
  const items = [{ youtubeId: 'a' }, { youtubeId: 'b' }]
  const findOne = t.mock.method(Session, 'findOne', () => ({ select: async () => ({ _id: 'phien' }) }))
  const distinct = t.mock.method(Song, 'distinct', async () => ['b'])
  assert.deepEqual(await library.withQueueState(items), [
    { youtubeId: 'a', inQueue: false },
    { youtubeId: 'b', inQueue: true },
  ])
  assert.deepEqual(distinct.mock.calls[0].arguments, [
    'youtubeId',
    { sessionId: 'phien', played: false, youtubeId: { $in: ['a', 'b'] } },
  ])

  findOne.mock.mockImplementation(() => ({ select: async () => null }))
  assert.ok((await library.withQueueState(items)).every((item) => item.inQueue === false))
  assert.equal(distinct.mock.callCount(), 1)
})

test('ghi thư viện: cộng lượt nguyên tử, thử lại đúng một lần khi hai người cùng thêm bài mới', async (t) => {
  const duplicate = Object.assign(new Error('E11000'), { code: 11000 })
  const update = t.mock.method(SongLibrary, 'updateOne', async () => {
    if (update.mock.callCount() === 0) throw duplicate
  })
  await library.record({ youtubeId: 'x', title: 'Bài Đó', channel: 'Kênh', duration: 200, userId: 'u' })
  assert.equal(update.mock.callCount(), 2)
  const [filter, change, options] = update.mock.calls[1].arguments
  assert.deepEqual(filter, { youtubeId: 'x' })
  assert.deepEqual(change.$inc, { playCount: 1 })
  assert.equal(change.$set.searchKey, 'bai do kenh')
  assert.equal(options.upsert, true)

  update.mock.mockImplementation(async () => { throw new Error('mất kết nối') })
  await assert.rejects(library.record({ youtubeId: 'x', title: 'Bài' }), /mất kết nối/)
  assert.equal(update.mock.callCount(), 3)
})
