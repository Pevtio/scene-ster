// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import ExcelJS from 'exceljs'
import { afterEach, expect, it } from 'vitest'
import App from './App'

afterEach(() => { cleanup(); window.location.hash = ''; localStorage.clear() })

async function fileFor(rows: unknown[][]): Promise<File> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Cards')
  rows.forEach(row => sheet.addRow(row))
  const buffer = await workbook.xlsx.writeBuffer()
  const file = new File([], 'cards.xlsx')
  Object.defineProperty(file, 'arrayBuffer', { value: async () => buffer })
  return file
}

it('blocks downloads for invalid rows and keeps valid imports only until reload', async () => {
  window.location.hash = '#cards'
  const { unmount } = render(<App />)
  const input = screen.getByLabelText('Import .xlsx')
  const invalid = await fileFor([
    ['url', 'artist', 'song', 'year'],
    ['https://youtu.be/abc', 'Artist', 'Title', 1999],
    ['bad url', '', '', 99999],
  ])
  fireEvent.change(input, { target: { files: [invalid] } })
  expect(await screen.findByText(/^Row 3: Invalid URL/)).toBeTruthy()
  expect((screen.getByRole('button', { name: 'Download PDF' }) as HTMLButtonElement).disabled).toBe(true)

  const valid = await fileFor([
    ['url', 'artist', 'song', 'year'],
    ['https://youtu.be/abc', 'Artist', 'Title', 1999],
  ])
  fireEvent.change(input, { target: { files: [valid] } })
  await waitFor(() => expect((screen.getByRole('button', { name: 'Download PDF' }) as HTMLButtonElement).disabled).toBe(false))
  window.location.hash = '#scan'
  fireEvent(window, new Event('hashchange'))
  window.location.hash = '#cards'
  fireEvent(window, new Event('hashchange'))
  expect((screen.getByRole('button', { name: 'Download PDF' }) as HTMLButtonElement).disabled).toBe(false)
  unmount()
  render(<App />)
  expect((screen.getByRole('button', { name: 'Download PDF' }) as HTMLButtonElement).disabled).toBe(true)
})
