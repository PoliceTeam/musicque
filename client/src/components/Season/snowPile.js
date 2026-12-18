// Tuyết đọng: mỗi bề mặt (mép trên khung, đáy màn hình) là một heightmap theo cột COL px.
export const COL = 4;

export const createSurface = (rect, maxHeight) => {
  const cols = Math.max(1, Math.ceil(rect.width / COL));
  return { left: rect.left, top: rect.top, width: rect.width, maxHeight, heights: new Float32Array(cols) };
};

/** Đổ tuyết vào cột gần x, lan nhẹ sang hai bên để lớp tuyết có dáng gò mềm. */
export function deposit(surface, x, amount) {
  const { heights, maxHeight } = surface;
  const col = Math.floor((x - surface.left) / COL);
  if (col < 0 || col >= heights.length) return false;
  const spread = [[0, 1], [-1, 0.6], [1, 0.6], [-2, 0.3], [2, 0.3], [-3, 0.12], [3, 0.12]];
  for (const [offset, weight] of spread) {
    const i = col + offset;
    if (i < 0 || i >= heights.length) continue;
    // Mép khung mỏng dần ra ngoài để tuyết không cắt vuông ở hai đầu.
    const edge = Math.min(i, heights.length - 1 - i);
    const edgeCap = Math.min(1, (edge + 1) / 6) * maxHeight;
    heights[i] = Math.min(edgeCap, heights[i] + amount * weight);
  }
  return true;
}

/** Độ cao tuyết tại x (0 nếu ngoài bề mặt). */
export function heightAt(surface, x) {
  const col = Math.floor((x - surface.left) / COL);
  if (col < 0 || col >= surface.heights.length) return 0;
  return surface.heights[col];
}

/** Tan dần + trượt: cột cao hơn hàng xóm nhiều thì chảy bớt sang bên. */
export function settle(surface, meltPerFrame) {
  const { heights } = surface;
  for (let i = 0; i < heights.length; i++) {
    heights[i] = Math.max(0, heights[i] - meltPerFrame);
    if (i > 0) {
      const diff = heights[i] - heights[i - 1];
      if (Math.abs(diff) > 2.5) {
        const move = diff * 0.25;
        heights[i] -= move;
        heights[i - 1] += move;
      }
    }
  }
}
