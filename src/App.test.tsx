// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from './App'

test('navigates and restores a screen from the URL', () => {
  window.location.hash = '#config'
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Config' })).toBeTruthy()
  window.location.hash = '#print'
  fireEvent(window, new Event('hashchange'))
  expect(screen.getByRole('heading', { name: 'Print' })).toBeTruthy()
})
