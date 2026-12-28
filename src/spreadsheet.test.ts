import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'
import { makeTemplate, readSpreadsheet } from './spreadsheet'

async function workbookBytes(rows: unknown[][], secondSheet = false): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Cards')
  rows.forEach(row => sheet.addRow(row))
  if (secondSheet) workbook.addWorksheet('Other')
  return workbook.xlsx.writeBuffer()
}

describe('spreadsheet import', () => {
  it('creates a template with the required columns', async () => {
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(await makeTemplate())
    expect([1, 2, 3, 4].map(column => workbook.worksheets[0].getRow(1).getCell(column).value)).toEqual(['url', 'artist', 'song', 'year'])
  })

  it('imports text, numbers, hyperlink URLs, and skips blank rows', async () => {
    const bytes = await workbookBytes([
      ['url', 'artist', 'song', 'year'],
      [{ text: 'Link', hyperlink: 'https://youtu.be/abc?si=x' }, ' Artist ', ' Song ', 1999],
      [],
      ['https://artist.bandcamp.com/track/a-song?bc=123', 'Artist 2', 'Song 2', '2000'],
    ])
    expect(await readSpreadsheet(bytes, 2026)).toEqual({ songs: [
      { url: 'https://www.youtube.com/watch?v=abc', artist: 'Artist', title: 'Song', year: 1999 },
      { url: 'https://artist.bandcamp.com/track/a-song', artist: 'Artist 2', title: 'Song 2', year: 2000 },
    ], errors: [] })
  })

  it('reports all invalid rows, including duplicate canonical URLs', async () => {
    const bytes = await workbookBytes([
      ['url', 'artist', 'song', 'year'],
      ['https://youtu.be/abc', 'Artist', 'Title', 2000],
      ['https://www.youtube.com/watch?v=abc&list=123', '', '', 2027],
      ['https://example.com', 'Artist', 'Title', '099'],
      ['https://open.spotify.com/track/def', 'Artist', 'Title', 2001],
    ])
    const result = await readSpreadsheet(bytes, 2026)
    expect(result.songs).toHaveLength(2)
    expect(result.errors).toEqual(expect.arrayContaining([
      expect.stringMatching(/^Row 3: Duplicate URL \(also row 2\)/),
      expect.stringMatching(/^Row 3: Artist/),
      expect.stringMatching(/^Row 3: Song/),
      expect.stringMatching(/^Row 3: Year/),
      expect.stringMatching(/^Row 4: This is not a supported/),
      expect.stringMatching(/^Row 4: Year/),
    ]))
    expect(result.errors).toHaveLength(6)
  })

  it('rejects formulas, missing headers, extra data, and multiple sheets', async () => {
    const formula = await workbookBytes([
      ['url', 'artist', 'song', 'year'],
      ['https://youtu.be/abc', 'Artist', 'Title', { formula: '1999', result: 1999 }],
      [null, null, null, null, 'unexpected'],
    ])
    const result = await readSpreadsheet(formula, 2026)
    expect(result.errors).toEqual(expect.arrayContaining([
      expect.stringMatching(/^Row 2: Year/),
      expect.stringMatching(/^Row 3: Unexpected value/),
    ]))
    expect((await readSpreadsheet(await workbookBytes([['url', 'artist', 'year']]))).errors).toContain('Row 1: Missing "song" column.')
    expect((await readSpreadsheet(await workbookBytes([['url', 'artist', 'song', 'year']], true))).errors).toContain('The workbook must contain exactly one worksheet.')
    expect((await readSpreadsheet(await makeTemplate())).errors).toContain('The worksheet has no song rows.')
  })
})
