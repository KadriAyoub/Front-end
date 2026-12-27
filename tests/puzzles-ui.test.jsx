// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import Puzzles from '../src/pages/Puzzles'

const recordAttempt = vi.fn()
vi.mock('../src/services/storage/useWorkspace', () => ({
  useWorkspace: () => ({ recordAttempt, settings: { sound: false } }),
}))
vi.mock('../src/components/chess/InteractiveBoard', () => ({ default: () => <div /> }))

afterEach(() => { cleanup(); recordAttempt.mockClear() })
it('distinguishes a legal non-mating attempt from invalid input', () => {
  render(<Puzzles />)
  fireEvent.click(screen.getByRole('button', { name: 'Back-rank mate' }))
  fireEvent.change(screen.getByLabelText('Enter a move'), { target: { value: 'e1e2' } })
  fireEvent.click(screen.getByRole('button', { name: 'Move' }))
  expect(screen.getByRole('status')).toHaveTextContent('legal, but it does not deliver checkmate')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(recordAttempt).toHaveBeenCalledWith({ id: 'back-rank', correct: false })
})
