import ExcelJS from 'exceljs'
import { parseSongUrl } from './songUrl'

export type Song = { url: string; artist: string; title: string; year: number }
export type ImportResult = { songs: Song[]; errors: string[] }

const columns = ['url', 'artist', 'song', 'year'] as const

export async function makeTemplate(): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Cards')
  sheet.addRow([...columns])
  sheet.columns.forEach(column => { column.width = 25 })
  return workbook.xlsx.writeBuffer()
}

function cellText(value: ExcelJS.CellValue): string | null {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim()
  if (typeof value === 'object' && 'hyperlink' in value && typeof value.hyperlink === 'string') return value.hyperlink.trim()
  if (typeof value === 'object' && 'richText' in value) return value.richText.map(part => part.text).join('').trim()
  return null
}

export async function readSpreadsheet(buffer: ArrayBuffer, currentYear = new Date().getFullYear()): Promise<ImportResult> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer)
  const sheet = workbook.worksheets[0]
  if (!sheet) return { songs: [], errors: ['The workbook has no worksheet.'] }
  if (workbook.worksheets.length !== 1) return { songs: [], errors: ['The workbook must contain exactly one worksheet.'] }
  const errors: string[] = []
  const songs: Song[] = []
  const header = sheet.getRow(1)
  const positions = new Map<string, number>()
  header.eachCell({ includeEmpty: false }, (cell, column) => {
    const name = cellText(cell.value)?.toLowerCase()
    if (!name || !columns.some(expected => expected === name)) errors.push(`Row 1: Unexpected column ${column}. Use the downloaded template.`)
    else if (positions.has(name)) errors.push(`Row 1: Duplicate "${name}" column.`)
    else positions.set(name, column)
  })
  for (const column of columns) if (!positions.has(column)) errors.push(`Row 1: Missing "${column}" column.`)
  if (errors.length) return { songs, errors }

  const seen = new Map<string, number>()
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return
    const entries = columns.map(column => cellText(row.getCell(positions.get(column)!).value))
    let extraValues = false
    row.eachCell({ includeEmpty: false }, (_cell, column) => {
      if (![...positions.values()].includes(column)) extraValues = true
    })
    if (entries.every(value => value === '') && !extraValues) return
    const [url, artist, title, year] = entries
    const rowErrors: string[] = []
    let canonicalUrl = ''
    if (url === null) rowErrors.push('URL must be text, not a formula or other value.')
    else {
      const parsed = parseSongUrl(url)
      if (!parsed.ok) rowErrors.push(parsed.error)
      else {
        canonicalUrl = parsed.value.canonicalUrl
        const previous = seen.get(canonicalUrl)
        if (previous !== undefined) rowErrors.push(`Duplicate URL (also row ${previous}).`)
        else seen.set(canonicalUrl, rowNumber)
      }
    }
    if (!artist) rowErrors.push('Artist is required and must be text.')
    if (!title) rowErrors.push('Song is required and must be text.')
    if (!year || !/^\d{4}$/.test(year) || Number(year) > currentYear) rowErrors.push(`Year must be four digits and no later than ${currentYear}.`)
    row.eachCell({ includeEmpty: false }, (_cell, column) => {
      if (![...positions.values()].includes(column)) rowErrors.push(`Unexpected value in column ${column}.`)
    })
    errors.push(...rowErrors.map(error => `Row ${rowNumber}: ${error}`))
    if (!rowErrors.length && artist && title && year) songs.push({ url: canonicalUrl, artist, title, year: Number(year) })
  })
  if (!songs.length && !errors.length) errors.push('The worksheet has no song rows.')
  return { songs, errors }
}
