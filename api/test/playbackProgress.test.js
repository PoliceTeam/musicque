const test = require('node:test')
const assert = require('node:assert/strict')

const { createProgress, parse } = require('../services/playbackProgress.service')

const SONG = 'a'.repeat(24)
const state = (extra = {}) => ({ songId: SONG, position: 10, duration: 200, playing: true, speaking: false, ...extra })

test('chỉ nhận songId hợp lệ và số hữu hạn không âm', () => {
  assert.deepEqual(parse({ ...state(), token: 'bi-mat', la: 1 }), state())
  assert.equal(parse(state({ position: 999 })).position, 200)
  assert.equal(parse(state({ position: 5, duration: 0 })).position, 5)
  assert.deepEqual([parse(state({ playing: 'yes' })).playing, parse(state({ speaking: 1 })).speaking], [false, false])
  for (const bad of [
    null, undefined, 'x', {}, state({ songId: 'abc' }), state({ songId: { $ne: null } }),
    state({ position: -1 }), state({ position: NaN }), state({ position: '10' }),
    state({ duration: Infinity }), state({ duration: null }),
  ]) assert.equal(parse(bad), null)
})

test('sync cộng thời gian trôi qua khi đang phát, đứng yên khi dừng, không vượt quá độ dài bài', () => {
  const progress = createProgress()
  assert.equal(progress.snapshot(0), null)
  progress.report('s1', state(), 1000)
  assert.equal(progress.snapshot(3500).position, 12.5)
  progress.report('s1', state({ position: 199 }), 4000)
  assert.equal(progress.snapshot(9000).position, 200)
  progress.report('s1', state({ position: 50, playing: false }), 10000)
  assert.equal(progress.snapshot(60000).position, 50)
})

test('mất tin quá 20 giây thì báo dừng thay vì đoán tiếp', () => {
  const progress = createProgress()
  progress.report('s1', state(), 0)
  assert.equal(progress.snapshot(20000).playing, true)
  assert.deepEqual(progress.snapshot(20001), state({ playing: false }))
})

test('tab admin đang dừng không ghi đè tab đang phát, nhưng tiếp quản được khi tab kia im lặng', () => {
  const progress = createProgress()
  progress.report('dang-phat', state(), 0)
  assert.equal(progress.report('tab-khac', state({ playing: false }), 2000), null)
  assert.equal(progress.snapshot(2000).playing, true)
  assert.ok(progress.report('dang-phat', state({ playing: false }), 2500))
  assert.ok(progress.report('dang-phat', state(), 3000))
  assert.ok(progress.report('tab-khac', state({ playing: false }), 9000))
})

test('chỉ máy đang giữ trạng thái rời đi mới phát bản tin dừng và xoá trạng thái', () => {
  const progress = createProgress()
  progress.report('s1', state({ speaking: true }), 0)
  assert.equal(progress.release('nguoi-xem', 1000), null)
  assert.deepEqual(progress.release('s1', 1000), state({ position: 11, playing: false }))
  assert.equal(progress.snapshot(1000), null)
  assert.equal(progress.release('s1', 1000), null)
})

test('socket: khách và user thường bị bỏ qua, admin được phát, đổi token thì xác thực lại', { timeout: 10000 }, async (t) => {
  const User = require('../models/user.model')
  const jwt = require('jsonwebtoken')
  const shared = require('../services/playbackProgress.service')
  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'playback-test-only'
  t.after(() => {
    shared.clear()
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  })
  const findById = t.mock.method(User, 'findById', async (id) => ({ _id: id, role: id === 'chu' ? 'admin' : 'user' }))
  const token = (userId) => jwt.sign({ userId }, process.env.JWT_SECRET)

  const { createServer } = require('node:http')
  const { Server } = require('socket.io')
  const { io: connect } = require(require.resolve('socket.io-client', { paths: [process.cwd(), `${__dirname}/../../client`] }))
  const server = createServer()
  const io = new Server(server)
  io.on('connection', require('../sockets/playback.socket'))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${server.address().port}`
  const [admin, viewer] = [0, 1].map(() => connect(url, { transports: ['websocket'], forceNew: true }))
  t.after(async () => { admin.disconnect(); viewer.disconnect(); await new Promise((resolve) => io.close(resolve)) })
  const next = () => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Thiếu player_progress')), 2000)
    viewer.once('player_progress', (data) => { clearTimeout(timer); resolve(data) })
  })
  await Promise.all([admin, viewer].map((socket) => new Promise((resolve) => socket.on('connect', resolve))))

  // Tin bị từ chối đi trước trên cùng kết nối: nếu lọt thì bản tin đầu tiên nhận được sẽ sai vị trí.
  viewer.emit('player:progress', state({ position: 1 }))
  viewer.emit('player:progress', { ...state({ position: 2 }), token: 'gia-mao' })
  viewer.emit('player:progress', { ...state({ position: 3 }), token: token('nhan-vien') })
  admin.emit('player:progress', { ...state({ position: 4 }), token: token('nhan-vien') })
  admin.emit('player:progress', { ...state({ position: -4 }), token: token('chu') })
  admin.emit('player:progress', null)
  const first = next()
  admin.emit('player:progress', { ...state({ position: 5 }), token: token('chu') })
  assert.deepEqual(await first, state({ position: 5 }))
  assert.equal(shared.snapshot().position >= 5, true)

  // Cùng token không truy DB lại.
  const lookups = findById.mock.callCount()
  const second = next()
  admin.emit('player:progress', { ...state({ position: 7 }), token: token('chu') })
  assert.equal((await second).position, 7)
  assert.equal(findById.mock.callCount(), lookups)

  const synced = next()
  viewer.emit('player:sync')
  const latest = await synced
  assert.ok(latest.position >= 7 && latest.position < 9)

  const stopped = next()
  admin.disconnect()
  assert.equal((await stopped).playing, false)
  assert.equal(shared.snapshot(), null)
})
