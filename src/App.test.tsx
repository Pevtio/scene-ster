// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import App from './App'

afterEach(() => { localStorage.clear(); window.location.hash = '' })

test('navigates between Cards and Scan, accepting old bookmarks', () => {
  window.location.hash = '#config'
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Cards' })).toBeTruthy()
  window.location.hash = '#play'
  fireEvent(window, new Event('hashchange'))
  expect(screen.getByRole('heading', { name: 'Scan' })).toBeTruthy()
})

test('removes old game data without touching other storage', async () => {
  localStorage.setItem('scene-ster-library-v1', 'old')
  localStorage.setItem('scene-ster-library-v2', 'old')
  localStorage.setItem('other-app', 'keep')
  render(<App />)
  await waitFor(() => {
    expect(localStorage.getItem('scene-ster-library-v1')).toBeNull()
    expect(localStorage.getItem('scene-ster-library-v2')).toBeNull()
  })
  expect(localStorage.getItem('other-app')).toBe('keep')
})
