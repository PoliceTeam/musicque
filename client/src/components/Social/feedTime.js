import { formatActivityTime } from '../../utils/activityFeed'

/** Giờ trong cột hẹp: cùng ngày chỉ cần giờ:phút, khác ngày giữ "24/12 14:05". */
export const feedTime = (timestamp) => formatActivityTime(timestamp).replace(/^(\d{1,2}:\d{2}):\d{2}$/, '$1')
