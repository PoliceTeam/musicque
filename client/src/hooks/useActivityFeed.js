import { useCallback, useEffect, useState } from 'react';
import { getLookbackShares } from '../services/api';
import { lookbackShareToEvent, mergeActivityItems, prependActivityItem } from '../utils/activityFeed';

const useActivityFeed = (socket) => {
  const [items, setItems] = useState([]);

  // Bài chia sẻ Lookback được lưu lại nên F5 vẫn còn trên feed.
  useEffect(() => {
    let cancelled = false;
    getLookbackShares(20)
      .then((response) => {
        if (cancelled) return;
        const events = (response.data?.shares || []).map(lookbackShareToEvent);
        setItems((prev) => mergeActivityItems(prev, events));
      })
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
