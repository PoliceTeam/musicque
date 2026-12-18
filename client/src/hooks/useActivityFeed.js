import { useCallback, useEffect, useState } from 'react';
import { mergeActivityItems, prependActivityItem } from '../utils/activityFeed';

const useActivityFeed = (socket) => {
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleActivity = (event) => {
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
