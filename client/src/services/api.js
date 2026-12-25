import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL;

export const getLuckyRainState = () => api.get('/api/lucky-rain/state');
export const claimLuckyRain = (roundId) => api.post('/api/lucky-rain/claim', { roundId });

/** Hoạt động gần đây của phòng (server giữ trong RAM), nạp một lần khi mở trang. */
export const getRecentActivity = () => api.get('/api/activity/recent');
export const getChristmasState = () => api.get('/api/christmas/state');
export const openChristmasGift = () => api.post('/api/christmas/open');
export const reactChristmasGift = (giftId, emoji) => api.post(`/api/christmas/gifts/${giftId}/react`, { emoji });

export const fetchSecretShiftRooms = () => api.get('/api/secret-shift/rooms');

// Tạo instance axios
const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Một token duy nhất cho cả user thường và admin
export const TOKEN_STORAGE_KEY = "musicque_token";
const DEVICE_STORAGE_KEY = "musicque_device_id";

const createDeviceId = () => {
  if (crypto.randomUUID) return crypto.randomUUID();

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
};

const getDeviceId = () => {
  let deviceId = localStorage.getItem(DEVICE_STORAGE_KEY);
  if (!deviceId) {
    deviceId = createDeviceId();
    localStorage.setItem(DEVICE_STORAGE_KEY, deviceId);
  }
  return deviceId;
};

export const getStoredToken = () => localStorage.getItem(TOKEN_STORAGE_KEY);

export const setStoredToken = (token) => {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
};

// Thêm interceptor để gắn token vào header
api.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Token hết hạn / bị thu hồi → xoá và báo cho AuthContext biết
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && getStoredToken()) {
      setStoredToken(null);
      window.dispatchEvent(new CustomEvent("musicque:unauthenticated"));
    }
    return Promise.reject(error);
  }
);

// Auth API
export const register = (username, password, displayName, email) =>
  api.post(
    "/api/auth/register",
    { username, password, displayName, ...(email ? { email } : {}) },
    { headers: { "X-Musicque-Device": getDeviceId() } },
  );

export const login = (username, password) =>
  api.post("/api/auth/login", { username, password });

export const fetchSsoStatus = () => api.get('/api/auth/sso/status');
export const logoutSession = () => api.post('/api/auth/logout', {});
export const fetchMe = () => api.get("/api/auth/me");

export const updateMyAvatar = (avatarId) =>
  api.patch("/api/auth/me/avatar", { avatarId });

export const updateMyProfile = (profile) =>
  api.patch("/api/auth/me/profile", profile);

export const changeMyPassword = (passwords) =>
  api.patch("/api/auth/me/password", passwords);

// Polite Coins API
export const getCoinBalance = () => api.get("/api/coins/me");
export const getCoinLeaderboard = (config = {}) =>
  api.get("/api/coins/leaderboard", config);
export const getCoinEconomyStats = (period = "30d", config = {}) =>
  api.get("/api/coins/admin/stats", { ...config, params: { period } });
export const claimDailyBonus = () => api.post("/api/coins/daily-bonus");

// Core Membership — mua bằng Polite Coins và tùy biến nhận diện
export const getCoreStatus = () => api.get("/api/core/me");
export const purchaseCore = (requestKey) =>
  api.post("/api/core/purchase", { requestKey });
export const updateCorePreferences = (preferences) =>
  api.patch("/api/core/preferences", preferences);

// Cho-Han (Bakuchi) API
export const getChohanState = () => api.get("/api/chohan/state");
export const getChohanHistory = (limit = 20) =>
  api.get(`/api/chohan/history?limit=${limit}`);
export const placeChohanBet = (side, amount) =>
  api.post("/api/chohan/bet", { side, amount });

// Lô đề — cược lô/đề theo kết quả XSMB, chốt 18:00, trả thưởng 19:00
export const getLotteryState = () => api.get("/api/lottery/state");
export const getLotteryResults = (limit = 7) =>
  api.get("/api/lottery/results", { params: { limit } });
export const getLotteryMyBets = (params = {}) =>
  api.get("/api/lottery/my-bets", {
    params: typeof params === "string" ? { dateKey: params } : params,
  });
export const getLotteryPublicBets = (params = {}) =>
  api.get("/api/lottery/bets", { params });
export const placeLotteryBet = (betType, numbers, amount) =>
  api.post("/api/lottery/bet", { betType, numbers, amount });

// Nối từ realtime trong phiên phát nhạc
export const getWordChainState = () => api.get("/api/word-chain/state");
export const getWordChainHistory = (limit = 10) =>
  api.get("/api/word-chain/history", { params: { limit } });
export const submitWordChainAnswer = (phrase, requestKey) =>
  api.post("/api/word-chain/answers", { phrase, requestKey });

export const getRedLightState = () => api.get("/api/red-light/state");
export const joinRedLight = (socketId) => api.post("/api/red-light/join", { socketId });
export const fillRedLightBots = (socketId) => api.post("/api/red-light/bots", { socketId });
export const leaveRedLight = (reason = "leave") => api.post("/api/red-light/leave", { reason });
export const sendRedLightInput = (holding) => api.post("/api/red-light/input", { holding });

// Bid PC để đẩy điểm bài hát
export const bidSong = (songId, amount) =>
  api.post(`/api/songs/${songId}/bid`, { amount });

// PC vote-next cho bài đang phát
export const getSongSkipState = (songId) => api.get(`/api/songs/${songId}/skip`);
export const contributeSongSkip = (songId, amount, requestKey) =>
  api.post(`/api/songs/${songId}/skip`, { amount, requestKey });

// Session API
// Thư viện bài team từng order (tức thì, không tốn quota) và tìm trên YouTube (tốn quota → chỉ gọi khi bấm Enter)
export const getSongLibrary = (q = "", limit = 8, config = {}) =>
  api.get("/api/songs/library", { ...config, params: { q, limit } });
export const searchYouTube = (q, config = {}) =>
  api.get("/api/songs/search", { ...config, params: { q } });
export const previewSong = (url, config = {}) =>
  api.get("/api/songs/preview", { ...config, params: { url } });
export const playSongNow = (songId) => api.post(`/api/songs/${songId}/play-now`);
export const getSessionOverview = (config = {}) => api.get("/api/sessions/overview", config);

export const startSession = () => api.post("/api/sessions/start");

export const endSession = () => api.post("/api/sessions/end");

export const getCurrentSession = () => api.get("/api/sessions/current");

export const getSessionPlaylist = (sessionId) =>
  api.get(`/api/sessions/${sessionId}/playlist`);

// Chat room theo phiên phát nhạc
export const getChatMessages = (sessionId, params = {}, config = {}) =>
  api.get(`/api/chat/sessions/${sessionId}/messages`, {
    ...config,
    params: { limit: 50, ...params },
  });

export const uploadChatImage = (image) => api.post("/api/chat/images", { image });

// Song API — danh tính người gửi lấy từ token, không truyền username nữa
export const addSong = (youtubeUrl, message) =>
  api.post("/api/songs", { youtubeUrl, message });

export const voteSong = (songId, voteType, playingId = undefined) =>
  api.post(`/api/songs/${songId}/vote`, { voteType, playingId });

export const markSongAsPlayed = (songId) =>
  api.post(`/api/songs/${songId}/played`);

export const removeSongFromPlaylist = (songId) =>
  api.delete(`/api/songs/${songId}`);

export const getCurrentSong = () => api.get("/api/songs/current");

export const getPlaylist = () => api.get("/api/songs/playlist");

export const markSongAsPlaying = (songId) =>
  api.post(`/api/songs/${songId}/playing`);

export const advanceSong = (songId) =>
  api.post(`/api/songs/${songId}/advance`);

// Weather API
export const getCurrentWeather = () => api.get("/api/weather");

// News API
export const getVnExpressNews = () => api.get("/api/news/vnexpress");

export const getTechNews = (page = 1, limit = 7, seed = 1) => api.get(`/api/news/tech?page=${page}&limit=${limit}&seed=${seed}`);

// Idioms API — trả 8 câu của ngày làm việc, client tự random 1 câu để hiển thị
export const getDailyIdioms = () =>
  api.get("/api/idioms/today", {
    // _t chống cache trung gian: số like/dislike phải luôn tươi
    params: { _t: Date.now() },
  });
export const getRandomIdiom = () => api.get("/api/idioms/random");
export const voteIdiom = (id, value) => api.post("/api/idioms/vote", { id, value });
export const rerollIdioms = () => api.post("/api/idioms/reroll");

// Bi-a 9 bóng — NPC dọn bàn (quỹ đạo do server mô phỏng sẵn)
// since = chỉ số cơ nhỏ nhất muốn nhận. Server chỉ tiết lộ các cơ đã tới lượt,
// và giấu kết quả của cơ đang mở kèo — nên client phải xin lại theo tiến độ.
export const getBilliardsCurrent = (since) =>
  api.get("/api/billiards/current", { params: since === undefined ? {} : { since } });
export const getBilliardsSummary = () => api.get("/api/billiards/summary");
export const getBilliardsGame = (id) => api.get(`/api/billiards/games/${id}`);
export const placeBilliardsBet = (payload) => api.post("/api/billiards/bet", payload);
export const getBilliardsMyBets = (gameId) =>
  api.get("/api/billiards/my-bets", { params: { gameId } });

// Cờ tướng giải thế — mọi nước đi và giao dịch PC đều do server xác nhận
export const getXiangqiConfig = () => api.get("/api/xiangqi/config");
export const getActiveXiangqiGame = () => api.get("/api/xiangqi/games/active");
export const getXiangqiGame = (gameId) => api.get(`/api/xiangqi/games/${gameId}`);
export const startXiangqiGame = (difficulty, requestKey) =>
  api.post("/api/xiangqi/games", { difficulty, requestKey });
export const playXiangqiMove = (gameId, from, to, expectedPlyVersion) =>
  api.post(`/api/xiangqi/games/${gameId}/moves`, { from, to, expectedPlyVersion });
export const getXiangqiHint = (gameId) => api.post(`/api/xiangqi/games/${gameId}/hint`);
export const getXiangqiAnswer = (gameId) => api.post(`/api/xiangqi/games/${gameId}/answer`);
export const resignXiangqiGame = (gameId) => api.post(`/api/xiangqi/games/${gameId}/resign`);

// Ma Sói — server giữ toàn bộ vai bí mật, client chỉ gửi lựa chọn
export const getWerewolfConfig = () => api.get("/api/werewolf/config");
export const getWerewolfState = () => api.get("/api/werewolf/state");
export const getWerewolfSummary = () => api.get("/api/werewolf/summary");
export const getWerewolfHistory = (limit = 5) => api.get("/api/werewolf/history", { params: { limit } });
export const joinWerewolf = () => api.post("/api/werewolf/join");
export const leaveWerewolf = () => api.post("/api/werewolf/leave");
export const startWerewolf = () => api.post("/api/werewolf/start");
export const fillWerewolfBots = () => api.post("/api/werewolf/bots");
export const resetWerewolf = () => api.post("/api/werewolf/reset");
export const sendWerewolfAction = (payload) => api.post("/api/werewolf/action", payload);

// Audition (Au đi sần) — phòng nhảy nhiều người
export const getAuditionRooms = () => api.get("/api/audition/rooms");
export const getMyAuditionRoom = () => api.get("/api/audition/mine");
export const getAuditionRoom = (id) => api.get(`/api/audition/rooms/${id}`);
export const createAuditionRoom = (body) => api.post("/api/audition/rooms", body);
export const joinAuditionRoom = (id) => api.post(`/api/audition/rooms/${id}/join`);
export const leaveAuditionRoom = (id) => api.post(`/api/audition/rooms/${id}/leave`);
export const setAuditionCharacter = (id, charId) => api.post(`/api/audition/rooms/${id}/character`, { charId });
export const setAuditionSettings = (id, body) => api.post(`/api/audition/rooms/${id}/settings`, body);
export const startAuditionRoom = (id) => api.post(`/api/audition/rooms/${id}/start`);
export const setAuditionReady = (id, ready) => api.post(`/api/audition/rooms/${id}/ready`, { ready });
export const addAuditionBot = (id, skill) => api.post(`/api/audition/rooms/${id}/bots`, { skill });
export const removeAuditionBot = (id, botId) => api.delete(`/api/audition/rooms/${id}/bots/${botId}`);
export const reportAuditionTurn = (id, body) => api.post(`/api/audition/rooms/${id}/report`, body);
export const sendAuditionChat = (id, text) => api.post(`/api/audition/rooms/${id}/chat`, { text });
export const finishAuditionGame = (id, gameNo) => api.post(`/api/audition/rooms/${id}/done`, { gameNo });
export const setWerewolfReady = (ready) => api.post("/api/werewolf/ready", { ready });
export const sendWerewolfChat = (content) => api.post("/api/werewolf/chat", { content });
export const getWerewolfSettings = () => api.get("/api/werewolf/settings");
export const updateWerewolfSettings = (payload) => api.put("/api/werewolf/settings", payload);

// TTS API (VieNeu-TTS)
export const generateTTS = (songId, config = {}) =>
  api.post(`/api/tts/generate/${songId}`, {}, config);
export const warmupTTS = (config = {}) => api.post("/api/tts/warmup", {}, config);
export const getTTSVoices = () => api.get("/api/tts/voices");
export const getTTSHealth = () => api.get("/api/tts/health");

export default api;

export const tableGameApi = {
  create: (game, payload) => api.post(`/api/${game}/tables`, payload),
  quickJoin: (game, payload) => api.post(`/api/${game}/quick-join`, payload),
  config: (game) => api.get(`/api/${game}/config`),
  tables: (game) => api.get(`/api/${game}/tables`),
  table: (game, id) => api.get(`/api/${game}/tables/${id}`),
  action: (game, id, action, payload) => api.post(`/api/${game}/tables/${id}/${action}`, payload),
};

// Cờ thú (Jungle) — PvP có cược và tập với máy
export const getJungleConfig = () => api.get("/api/jungle/config");
export const getJungleLobby = () => api.get("/api/jungle/lobby");
export const getJungleActive = () => api.get("/api/jungle/games/active");
export const getJunglePracticeActive = () => api.get("/api/jungle/practice/active");
export const getJungleGame = (id) => api.get(`/api/jungle/games/${id}`);
export const createJungleGame = () => api.post("/api/jungle/games");
export const createJunglePractice = (payload) => api.post("/api/jungle/practice", payload);
export const joinJungleGame = (id) => api.post(`/api/jungle/games/${id}/join`);
export const cancelJungleGame = (id) => api.post(`/api/jungle/games/${id}/cancel`);
export const playJungleMove = (id, payload) => api.post(`/api/jungle/games/${id}/moves`, payload);
export const resignJungleGame = (id) => api.post(`/api/jungle/games/${id}/resign`);
export const offerJungleDraw = (id) => api.post(`/api/jungle/games/${id}/draw/offer`);
export const acceptJungleDraw = (id) => api.post(`/api/jungle/games/${id}/draw/accept`);
export const declineJungleDraw = (id) => api.post(`/api/jungle/games/${id}/draw/decline`);

// Cờ tướng PvP — phòng hai người, cược mặc định 30 PC mỗi bên
export const getActiveXiangqiPvp = () => api.get('/api/xiangqi/pvp/active');
export const getXiangqiPvp = (id) => api.get(`/api/xiangqi/pvp/${id}`);
export const createXiangqiPvp = () => api.post('/api/xiangqi/pvp');
export const joinXiangqiPvp = (code) => api.post('/api/xiangqi/pvp/join', { code });
export const moveXiangqiPvp = (id, from, to, expectedPlyVersion) =>
  api.post(`/api/xiangqi/pvp/${id}/moves`, { from, to, expectedPlyVersion });
export const actionXiangqiPvp = (id, action, expectedPlyVersion) =>
  api.post(`/api/xiangqi/pvp/${id}/actions`, { action, expectedPlyVersion });

export const forgotPassword = (identifier) => api.post('/api/auth/forgot-password', { identifier });
export const claimIceCityIntro = () => api.post('/api/auth/me/ice-city-intro');
export const handoff = async (target, windowTarget = '_self') => {
  const { data } = await api.post('/api/auth/handoff', { target });
  const form = document.createElement('form'); form.method = 'POST'; form.action = data.url; form.target = windowTarget; form.hidden = true;
  const input = document.createElement('input'); input.type = 'hidden'; input.name = 'token'; input.value = data.token;
  form.append(input); document.body.append(form);
  try { form.submit(); } finally { form.remove(); }
};

// Lookback cuối năm
export const getLookbackSystem = () => api.get("/api/lookback/system");
export const getLookbackMine = () => api.get("/api/lookback/me");
export const shareLookbackCard = (cardKey) => api.post("/api/lookback/share", { cardKey });
export const unshareLookbackCard = (cardKey) => api.delete(`/api/lookback/share/${cardKey}`);
export const getLookbackShares = (limit = 20) =>
  api.get("/api/lookback/shares", { params: { limit } });
