import { readFileSync } from 'node:fs'
import { decodePDFRawStream, PDFArray, PDFDocument, PDFRawStream } from 'pdf-lib'
import QRCode from 'qrcode'
import { describe, expect, it } from 'vitest'
import { alignmentSongs, makeCardsPdf, planCards } from './cards'

const font = readFileSync(new URL('./assets/NotoSans-Regular.ttf', import.meta.url))
const settings = { flip: 'long' as const, offsetX: 0, offsetY: 0 }
const mm = (value: number) => value * 72 / 25.4

function pageContent(pdf: PDFDocument, page: number): string {
  const contents = pdf.context.lookup(pdf.getPage(page).node.Contents())
  if (!(contents instanceof PDFArray)) throw new Error('Expected PDF content streams')
  return contents.asArray().map(ref => {
    const stream = pdf.context.lookup(ref)
    if (!(stream instanceof PDFRawStream)) throw new Error('Expected a PDF stream')
    return new TextDecoder().decode(decodePDFRawStream(stream).decode())
  }).join('\n')
}

describe('print layout', () => {
  const songs = [...alignmentSongs(), { ...alignmentSongs()[0], title: 'last' }]

  it('orders sheet fronts and backs and mirrors columns including a partial last sheet', () => {
    const pages = planCards(songs, 'long')
    expect(pages.map(page => [page.sheet, page.side, page.cards.length])).toEqual([
      [1, 'front', 12], [1, 'back', 12], [2, 'front', 1], [2, 'back', 1],
    ])
    expect(pages[0].cards[0]).toMatchObject({ column: 0, row: 0, rotate: false })
    expect(pages[1].cards[0]).toMatchObject({ column: 2, row: 0, rotate: false })
    expect(pages[2].cards[0]).toMatchObject({ song: { title: 'last' }, column: 0, row: 0 })
    expect(pages[3].cards[0]).toMatchObject({ song: { title: 'last' }, column: 2, row: 0 })
  })

  it('mirrors rows and rotates backs for short-edge flipping', () => {
    const pages = planCards(songs, 'short')
    expect(pages[1].cards[0]).toMatchObject({ column: 0, row: 3, rotate: true })
    expect(pages[1].cards[11]).toMatchObject({ column: 2, row: 0, rotate: true })
    expect(pages[3].cards[0]).toMatchObject({ column: 0, row: 3, rotate: true })
  })

  it('produces the expected A4 pages and a two-page one-sheet test', async () => {
    const pdf = await PDFDocument.load(await makeCardsPdf(songs, settings, font))
    expect(pdf.getPageCount()).toBe(4)
    for (const page of pdf.getPages()) {
      expect(page.getWidth()).toBeCloseTo(210 * 72 / 25.4)
      expect(page.getHeight()).toBeCloseTo(297 * 72 / 25.4)
    }
    expect((pageContent(pdf, 0).match(/ Tj/g) ?? [])).toHaveLength(0)
    expect((pageContent(pdf, 1).match(/ Tj/g) ?? [])).toHaveLength(36)
    expect((pageContent(pdf, 2).match(/ Tj/g) ?? [])).toHaveLength(0)
    expect((pageContent(pdf, 3).match(/ Tj/g) ?? [])).toHaveLength(3)
    const matrix = pageContent(pdf, 3).match(/1 0 0 1 ([\d.]+) ([\d.]+) Tm/)
    expect(matrix).not.toBeNull()
    expect(Number(matrix![1])).toBeGreaterThan(mm(135))
    expect(Number(matrix![1])).toBeLessThan(mm(195))
    const test = await PDFDocument.load(await makeCardsPdf(alignmentSongs(), { ...settings, flip: 'short' }, font))
    expect(test.getPageCount()).toBe(2)
    const shortMatrix = pageContent(test, 1).match(/-1 [\d.e-]+ -[\d.e-]+ -1 ([\d.]+) ([\d.]+) Tm/)
    expect(shortMatrix).not.toBeNull()
    expect(Number(shortMatrix![1])).toBeGreaterThan(mm(15))
    expect(Number(shortMatrix![1])).toBeLessThan(mm(75))
    expect(Number(shortMatrix![2])).toBeGreaterThan(mm(28.5))
    expect(Number(shortMatrix![2])).toBeLessThan(mm(88.5))
  })

  it('draws the complete QR at 40 mm including a four-module quiet zone', async () => {
    const song = songs[0]
    const pdf = await PDFDocument.load(await makeCardsPdf([song], settings, font))
    const content = pageContent(pdf, 0)
    const qr = QRCode.create(song.url, { errorCorrectionLevel: 'M' })
    const rectangles = [...content.matchAll(/1 0 0 1 ([\d.]+) ([\d.]+) cm\n1 0 0 1 0 0 cm\n1 0 0 1 0 0 cm\n0 0 m\n0 ([\d.]+) l/g)]
    expect(rectangles).toHaveLength(qr.modules.data.filter(Boolean).length)
    const cell = mm(40) / (qr.modules.size + 8)
    expect(Number(rectangles[0][3])).toBeCloseTo(cell)
    expect(Number(rectangles[0][1])).toBeCloseTo(mm(15 + 10) + 4 * cell)
    expect(Number(rectangles[0][2])).toBeCloseTo(mm(297 - 28.5 - 60 + 10) + (4 + qr.modules.size - 1) * cell)
  })

  it('embeds accents and refuses unsupported glyphs or text too long to fit', async () => {
    const accented = { ...songs[0], artist: 'Őrült zenész', title: 'Tűz és fény' }
    await expect(makeCardsPdf([accented], settings, font)).resolves.toBeInstanceOf(Uint8Array)
    await expect(makeCardsPdf([{ ...accented, title: 'Song 😀' }], settings, font)).rejects.toThrow('U+1F600')
    await expect(makeCardsPdf([{ ...accented, title: 'a'.repeat(2000) }], settings, font)).rejects.toThrow('too long')
  })

  it('rejects offsets that would push cards off the page', async () => {
    await expect(makeCardsPdf(songs, { ...settings, offsetX: 15.1 }, font)).rejects.toThrow('offset')
    await expect(makeCardsPdf([], settings, font)).rejects.toThrow('at least one song')
  })

  it('moves only back-page artwork by the requested offsets', async () => {
    const original = await PDFDocument.load(await makeCardsPdf([songs[0]], settings, font))
    const shifted = await PDFDocument.load(await makeCardsPdf([songs[0]], { ...settings, offsetX: 2, offsetY: -3 }, font))
    expect(pageContent(original, 0)).toEqual(pageContent(shifted, 0))
    const position = (pdf: PDFDocument) => {
      const match = pageContent(pdf, 1).match(/1 0 0 1 ([\d.]+) ([\d.]+) Tm/)
      if (!match) throw new Error('Missing card text')
      return [Number(match[1]), Number(match[2])]
    }
    const before = position(original)
    const after = position(shifted)
    expect(after[0] - before[0]).toBeCloseTo(mm(2))
    expect(after[1] - before[1]).toBeCloseTo(mm(-3))
  })
})
