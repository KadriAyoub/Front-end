import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { localTeacher } from '../src/services/ai/teacher'

describe('local teacher guidance', () => {
  const fen = new Chess().fen()
  it('explains a named legal move without claiming an evaluation', () => {
    expect(localTeacher(fen, 'Why play e4?')).toContain('pawn from e2 to e4')
    expect(localTeacher(fen, 'Why play e4?')).toContain('central square')
  })
  it('keeps hints conceptual and explains supported concepts', () => {
    expect(localTeacher(fen, 'Give me a hint')).toContain('checks, captures, and threats')
    expect(localTeacher(fen, 'What is a fork?')).toContain('two or more targets')
  })
})
