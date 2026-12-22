import type { ResumeStyleConfig as Style } from '../../types'
import { photoSize } from './design'
export async function compress(file: File) {
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type) || file.size > 15000000) throw Error()
  const img = await createImageBitmap(file)
  try {
    const scale = Math.min(400 / Math.max(img.width, img.height), 1)
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.width * scale))
    c.height = Math.max(1, Math.round(img.height * scale))
    const ctx = c.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.82)
  } finally {
    img.close()
  }
}
// Use the same crop for preview, print and Word.
export async function portrait(src: string, s: Style) {
  if (!/^data:image\/(jpeg|webp|png);base64,/.test(src)) throw Error('Invalid photo')
  const img = new Image()
  img.src = src
  await img.decode()
  const [w, h] = photoSize(s),
    c = document.createElement('canvas')
  c.width = w * 2
  c.height = h * 2
  const ctx = c.getContext('2d')!,
    scale = Math.max(w / img.width, h / img.height) * s.zoom
  ctx.scale(2, 2)
  ctx.beginPath()
  ctx.roundRect(1, 1, w - 2, h - 2, s.shape === 'circle' ? w / 2 : s.shape === 'rounded' ? 10 : 0)
  ctx.clip()
  ctx.filter = s.grayscale ? 'grayscale(1)' : 'none'
  ctx.drawImage(
    img,
    ((w - img.width * scale) * s.x) / 100,
    ((h - img.height * scale) * s.y) / 100,
    img.width * scale,
    img.height * scale,
  )
  if (s.ring) {
    ctx.filter = 'none'
    ctx.lineWidth = 3
    ctx.strokeStyle = s.accent
    ctx.stroke()
  }
  return c.toDataURL('image/png')
}
