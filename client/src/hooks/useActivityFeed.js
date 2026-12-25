import { useCallback, useEffect, useState } from 'react';
import { getLookbackShares, getRecentActivity } from '../services/api';
import { lookbackShareToEvent, mergeActivityItems, prependActivityItem } from '../utils/activityFeed';

const useActivityFeed = (socket) => {
  const [items, setItems] = useState([]);

  // Vừa mở trang đã thấy phòng đang làm gì: hoạt động gần đây (RAM của server) và bài Lookback đã lưu.
  useEffect(() => {
    let cancelled = false;
    const seed = (events) => {
      if (!cancelled) setItems((prev) => mergeActivityItems(prev, events));
    };
    getRecentActivity()
      .then(({ data }) => seed(data?.events || []))
      .catch(() => {});
    getLookbackShares(20)
      .then(({ data }) => seed((data?.shares || []).map(lookbackShareToEvent)))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!socket) return undefined;

    const handleActivity = (event) => {
      if (event?.type === 'lookback_unshared') {
        setItems((prev) => prev.filter((item) => item.share?.id !== event.shareId));
        return;
      }
      setItems((prev) => prependActivityItem(prev, event));
    };

    socket.on('activity_event', handleActivity);

    return () => {
      socket.off('activity_event', handleActivity);
    };
  }, [socket]);

  const clearItems = () => setItems([]);
  const seedItems = useCallback((events) => setItems((prev) => mergeActivityItems(prev, events)), []);

  return { items, clearItems, seedItems };
};

export default useActivityFeed;
