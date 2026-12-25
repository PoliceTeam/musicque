// Lấy màu chủ đạo của ảnh bài hát để nhuộm sân khấu. Tính trong OKLCH để độ sáng luôn cố định,
// nhờ đó chữ trắng trên nền luôn đủ tương phản dù ảnh sáng hay tối.
const toLinear = (c) => {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}

export const rgbToOklch = (r, g, b) => {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)]
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { l: L, c: Math.hypot(a, bb), h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 }
}

/** pixels: mảng RGBA phẳng. Chọn sắc độ có tổng độ rực lớn nhất; ảnh xám trả chroma rất thấp. */
export const pickAmbient = (pixels) => {
  const bins = Array.from({ length: 24 }, () => ({ weight: 0, x: 0, y: 0, c: 0 }))
  for (let i = 0; i < pixels.length; i += 4) {
    const { l, c, h } = rgbToOklch(pixels[i], pixels[i + 1], pixels[i + 2])
    if (l < 0.12 || l > 0.97) continue
    const weight = c * c
    const bin = bins[Math.floor(h / 15) % 24]
    bin.weight += weight
    bin.x += Math.cos((h * Math.PI) / 180) * weight
    bin.y += Math.sin((h * Math.PI) / 180) * weight
    bin.c += c * weight
  }
  const best = bins.reduce((a, b) => (b.weight > a.weight ? b : a))
  if (best.weight === 0) return { h: 260, c: 0.015 }
  const h = ((Math.atan2(best.y, best.x) * 180) / Math.PI + 360) % 360
  return { h: Math.round(h), c: Number(Math.min(0.15, Math.max(0.02, best.c / best.weight)).toFixed(3)) }
}

export const ambientVars = ({ h, c }) => ({
  '--amb': `oklch(0.4 ${c} ${h})`,
  '--amb-hi': `oklch(0.5 ${c} ${h})`,
  '--amb-lo': `oklch(0.28 ${Number((c * 0.75).toFixed(3))} ${h})`,
})
