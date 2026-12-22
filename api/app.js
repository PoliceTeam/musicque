const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth.routes');
const sessionRoutes = require('./routes/session.routes');
const songRoutes = require('./routes/song.routes');
const weatherRoutes = require('./routes/weather.routes');
const lunchVoteRoutes = require('./routes/lunchVote.routes');
const newsRoutes = require('./routes/news.routes');
const ttsRoutes = require('./routes/tts.routes');
const idiomsRoutes = require('./routes/idioms.routes');
const coinsRoutes = require('./routes/coins.routes');
const chohanRoutes = require('./routes/chohan.routes');
const billiardsRoutes = require('./routes/billiards.routes');
const chatRoutes = require('./routes/chat.routes');
const xiangqiRoutes = require('./routes/xiangqi.routes');
const wordChainRoutes = require('./routes/wordChain.routes');
const redLightRoutes = require('./routes/redLight.routes');
const lotteryRoutes = require('./routes/lottery.routes');
const coreMembershipRoutes = require('./routes/coreMembership.routes');
const werewolfRoutes = require('./routes/werewolf.routes');
const auditionRoutes = require('./routes/audition.routes');
const jungleRoutes = require('./routes/jungle.routes');
const { errorHandler } = require('./middlewares/error.middleware');
const { createCorsOrigin } = require('./utils/cors');

const app = express();

// Cấu hình CORS
const corsMiddleware = cors({
  origin: createCorsOrigin(),
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Musicque-Device', 'my-custom-header'],
  credentials: true
});
// Bàn giao là top-level form POST từ nền tảng khác; token ký xác thực riêng ở accept.
// Các route khác vẫn giữ nguyên Origin allowlist.
app.use((req, res, next) => {
  if (req.method === 'POST' && req.path === '/api/auth/handoff/accept') return next();
  return corsMiddleware(req, res, next);
});

app.use((req, res, next) => {
  if (req.method === 'POST' && req.path === '/api/chat/images') {
    return express.json({ limit: '2mb' })(req, res, next)
  }
  return express.json()(req, res, next)
})

// Health check API
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'API is running' });
});

// Cấu hình SSO thiếu hoặc sai thì dừng ngay khi khởi động, không âm thầm quay về JWT.
require('./services/sso.service').settings();

// Routes
app.use('/api/auth/sso', require('./routes/sso.routes'));
app.post('/api/auth/logout', require('./controllers/sso.controller').logout);
app.use('/api/auth', authRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/songs', songRoutes);
app.use('/api/weather', weatherRoutes);
app.use('/api/lunch-vote', lunchVoteRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/tts', ttsRoutes);
app.use('/api/idioms', idiomsRoutes);
app.use('/api/coins', coinsRoutes);
app.use('/api/lucky-rain', require('./routes/luckyRain.routes'));
app.use('/api/chohan', chohanRoutes);
app.use('/api/billiards', billiardsRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/xiangqi', xiangqiRoutes);
app.use('/api/word-chain', wordChainRoutes);
app.use('/api/thirteen', require('./routes/thirteen.routes'));
app.use('/api/red-light', redLightRoutes);
app.use('/api/lottery', lotteryRoutes);
app.use('/api/core', coreMembershipRoutes);
app.use('/api/werewolf', werewolfRoutes);
app.use('/api/audition', auditionRoutes);
app.use('/api/jungle', jungleRoutes);
app.use('/api/secret-shift', require('./routes/secretShift.routes'));
app.use('/api/hall', require('./routes/hall.routes'));
app.use('/api/christmas', require('./routes/christmasGift.routes'));
app.use('/api/lookback', require('./routes/lookback.routes'));

// Error handling
app.use(errorHandler);

module.exports = app; 
