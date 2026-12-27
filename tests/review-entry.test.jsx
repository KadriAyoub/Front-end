// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import MoveEntry from '../src/components/chess/MoveEntry'

afterEach(cleanup)
it('lets retry feedback handle a legal but incorrect coordinate move', () => {
  const onMove = vi.fn(() => false)
  render(<MoveEntry onMove={onMove} reportRejected={false} />)
  fireEvent.change(screen.getByLabelText('Enter a move'), { target: { value: 'g8e7' } })
  fireEvent.click(screen.getByRole('button', { name: 'Move' }))
  expect(onMove).toHaveBeenCalledWith('g8', 'e7', 'q')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Enter a move'), { target: { value: 'bad' } })
  fireEvent.click(screen.getByRole('button', { name: 'Move' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Enter a legal coordinate move')
})
