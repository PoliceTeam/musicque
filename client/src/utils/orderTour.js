/*
 * Hướng dẫn order bằng ô tìm ở topbar, nhớ theo trình duyệt:
 *   new   → chưa xem: Home chiếu đèn vào ô order kèm ba bước
 *   guide → đã xem: thanh chỉ dẫn trong ô order dẫn từng bước tới khi thêm được bài đầu tiên
 *   done  → đã order được hoặc tự ẩn
 */
export const ORDER_TOUR_KEY = 'musicque_order_tour'

export const readTour = () => {
  try {
    const saved = localStorage.getItem(ORDER_TOUR_KEY)
    return saved === 'guide' || saved === 'done' ? saved : 'new'
  } catch {
    return 'done' // Không nhớ được thì thôi, đừng hiện lại ở mỗi lần mở trang.
  }
}

export const writeTour = (stage) => {
  try { localStorage.setItem(ORDER_TOUR_KEY, stage) } catch { /* trình duyệt chặn lưu trữ */ }
}

/** Người dùng đang ở bước nào và cần làm gì tiếp. */
export const guideFor = ({ song, blocked, hasSession, query, localCount, youtube }) => {
  if (song) {
    if (blocked) return { step: 3, text: 'Bài này chưa gửi được. Đóng lại để chọn bài khác.' }
    if (!hasSession) return { step: 3, text: 'Khi có phiên nhạc, bạn gửi bài ở ngay bước này.' }
    return { step: 3, text: 'Viết lời nhắn nếu thích, rồi thêm bài vào hàng chờ.' }
  }
  if (!query) return { step: 1, text: 'Gõ tên bài hoặc ca sĩ. Dán link YouTube cũng được.' }
  if (youtube?.loading) return { step: 2, text: 'Kết quả sẽ hiện ngay bên dưới.' }
  if (youtube?.error) return { step: 1, text: 'Tạm chưa tìm được trên YouTube. Bạn dán link bài hát vào ô trên nhé.' }
  if (youtube) {
    return localCount || youtube.items.length
      ? { step: 2, text: 'Bấm vào bài bạn muốn nghe.' }
      : { step: 1, text: 'Thử gõ tên khác, hoặc dán link YouTube.' }
  }
  if (query.length < 2) return { step: 1, text: 'Gõ thêm vài chữ nữa.' }
  return localCount
    ? { step: 2, text: 'Thấy đúng bài thì bấm chọn. Chưa thấy thì nhấn Enter để tìm trên YouTube.' }
    : { step: 1, text: 'Nhấn Enter để tìm trên YouTube.' }
}
