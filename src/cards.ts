import fontkit from '@pdf-lib/fontkit'
import { degrees, PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import QRCode from 'qrcode'
import type { Song } from './data'
import { buildQrText } from './songUrl'

export type Flip = 'long' | 'short'
export type CardOptions = { flip: Flip; offsetX: number; offsetY: number }
export type CardPlacement = { song: Song; column: number; row: number; rotate: boolean }
export type SheetPage = { side: 'front' | 'back'; sheet: number; cards: CardPlacement[] }

const mm = (value: number) => value * 72 / 25.4
const PAGE_WIDTH = mm(210)
const PAGE_HEIGHT = mm(297)
const CARD = mm(60)
const LEFT = mm(15)
const TOP = mm(28.5)
const black = rgb(0, 0, 0)

export function planCards(songs: Song[], flip: Flip): SheetPage[] {
  const pages: SheetPage[] = []
  for (let start = 0; start < songs.length; start += 12) {
    const sheet = Math.floor(start / 12) + 1
    const cards = songs.slice(start, start + 12).map((song, index) => ({ song, column: index % 3, row: Math.floor(index / 3), rotate: false }))
    pages.push({ side: 'front', sheet, cards })
    pages.push({
      side: 'back', sheet,
      cards: cards.map(card => flip === 'long'
        ? { ...card, column: 2 - card.column }
        : { ...card, row: 3 - card.row, rotate: true }),
    })
  }
  return pages
}

export function unsupportedCharacters(songs: Song[], font: PDFFont): string[] {
  const characters = new Set(font.getCharacterSet())
  const missing = new Set<string>()
  for (const song of songs) {
    for (const char of `${song.artist}${song.title}`) {
      if (!/\s/u.test(char) && !characters.has(char.codePointAt(0)!)) missing.add(char)
    }
  }
  return [...missing]
}

function wrapText(text: string, font: PDFFont, size: number, width: number, maxLines: number): string[] | null {
  const words = text.trim().split(/\s+/u)
  const lines: string[] = []
  let line = ''
  const add = (value: string) => {
    const candidate = line ? `${line} ${value}` : value
    if (font.widthOfTextAtSize(candidate, size) <= width) line = candidate
    else { if (line) lines.push(line); line = value }
  }
  for (const word of words) {
    if (font.widthOfTextAtSize(word, size) <= width) {
      add(word)
      if (lines.length >= maxLines) return null
      continue
    }
    if (line) { lines.push(line); line = '' }
    if (lines.length >= maxLines) return null
    const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(word)
    for (const { segment } of graphemes) {
      if (font.widthOfTextAtSize(segment, size) > width) throw new Error('A character is too wide to fit on a card.')
      if (font.widthOfTextAtSize(line + segment, size) > width) {
        lines.push(line); line = ''
        if (lines.length >= maxLines) return null
      }
      line += segment
    }
    if (lines.length >= maxLines) return null
  }
  if (line) lines.push(line)
  return lines.length <= maxLines ? lines : null
}

function drawTextBlock(page: PDFPage, font: PDFFont, text: string, x: number, top: number, width: number, height: number, maxSize: number, rotate: boolean) {
  for (let size = maxSize; size >= 4; size -= 0.5) {
    const lineHeight = font.heightAtSize(size) * 1.1
    const lines = wrapText(text, font, size, width, Math.floor(height / lineHeight))
    if (!lines) continue
    const start = top - (height - lines.length * lineHeight) / 2 - font.heightAtSize(size, { descender: false })
    lines.forEach((line, index) => {
      const lineWidth = font.widthOfTextAtSize(line, size)
      const localX = x + (width - lineWidth) / 2
      const localY = start - index * lineHeight
      if (rotate) {
        page.drawText(line, { x: 2 * x + width - localX, y: 2 * top - height - localY, size, font, color: black, rotate: degrees(180) })
      } else {
        page.drawText(line, { x: localX, y: localY, size, font, color: black })
      }
    })
    return
  }
  throw new Error(`Text is too long to fit without clipping: ${text.slice(0, 80)}${text.length > 80 ? '…' : ''}. Shorten it before printing.`)
}

function drawGrid(page: PDFPage, offsetX: number, offsetY: number) {
  const x = LEFT + offsetX
  const top = PAGE_HEIGHT - TOP + offsetY
  for (let column = 0; column <= 3; column++) {
    page.drawLine({ start: { x: x + column * CARD, y: top }, end: { x: x + column * CARD, y: top - 4 * CARD }, thickness: 0.3, color: black })
  }
  for (let row = 0; row <= 4; row++) {
    page.drawLine({ start: { x, y: top - row * CARD }, end: { x: x + 3 * CARD, y: top - row * CARD }, thickness: 0.3, color: black })
  }
}

function drawQr(page: PDFPage, song: Song, x: number, y: number) {
  const qr = QRCode.create(buildQrText(song), { errorCorrectionLevel: 'M' })
  const { size, data } = qr.modules
  const width = mm(40)
  const cell = width / (size + 8)
  const originX = x + (CARD - width) / 2 + 4 * cell
  const originY = y + (CARD - width) / 2 + 4 * cell
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (data[row * size + col]) page.drawRectangle({ x: originX + col * cell, y: originY + (size - row - 1) * cell, width: cell, height: cell, color: black, borderWidth: 0 })
    }
  }
}

export async function makeCardsPdf(songs: Song[], options: CardOptions, fontBytes: Uint8Array): Promise<Uint8Array> {
  if (!songs.length) throw new Error('Choose a game containing at least one song.')
  if (!Number.isFinite(options.offsetX) || !Number.isFinite(options.offsetY) || Math.abs(options.offsetX) > 15 || Math.abs(options.offsetY) > 28.5) throw new Error('Back offset must keep the cards on the page: horizontal ±15 mm and vertical ±28.5 mm.')
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  const font = await pdf.embedFont(fontBytes, { subset: true })
  const missing = unsupportedCharacters(songs, font)
  if (missing.length) throw new Error(`Noto Sans cannot print these characters: ${missing.map(char => `${char} (U+${char.codePointAt(0)!.toString(16).toUpperCase()})`).join(', ')}. Edit the song details before printing.`)
  for (const layout of planCards(songs, options.flip)) {
    const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    const offsetX = layout.side === 'back' ? mm(options.offsetX) : 0
    const offsetY = layout.side === 'back' ? mm(options.offsetY) : 0
    drawGrid(page, offsetX, offsetY)
    for (const card of layout.cards) {
      const x = LEFT + card.column * CARD + offsetX
      const y = PAGE_HEIGHT - TOP - (card.row + 1) * CARD + offsetY
      if (layout.side === 'front') drawQr(page, card.song, x, y)
      else {
        const xText = x + mm(3)
        const width = CARD - mm(6)
        const position = (fromTop: number, height: number) => card.rotate ? y + mm(fromTop + height) : y + CARD - mm(fromTop)
        drawTextBlock(page, font, card.song.artist, xText, position(3, 15), width, mm(15), 14, card.rotate)
        drawTextBlock(page, font, String(card.song.year).padStart(4, '0'), xText, position(20, 17), width, mm(17), 30, card.rotate)
        drawTextBlock(page, font, card.song.title, xText, position(39, 18), width, mm(18), 14, card.rotate)
      }
    }
  }
  return pdf.save()
}

export function alignmentSongs(): Song[] {
  return Array.from({ length: 12 }, (_, index) => ({
    id: `alignment-${index + 1}`, source: 'youtube', url: `https://www.youtube.com/watch?v=alignment${index + 1}`,
    artist: `Alignment card ${index + 1}`, title: `Row ${Math.floor(index / 3) + 1} column ${index % 3 + 1}`, year: 2000 + index,
  }))
}
