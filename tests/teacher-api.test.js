import { describe, expect, it, vi } from 'vitest'
import { Chess } from 'chess.js'
import { createTeacherHandler } from '../server/teacher'

function request(body, origin = 'http://localhost:5173') {
  return { body, ip: '127.0.0.1', get: () => origin }
}
function response() {
  return { code: 200, status(code) { this.code = code; return this }, json(body) { this.body = body; return this } }
}
const fen = new Chess().fen()
describe('teacher API', () => {
  it('uses server-verified context and keeps credentials out of the response', async () => {
    const verify = vi.fn().mockResolvedValue({ bestMove: 'e4', evaluation: { type: 'cp', value: 30 } })
    const fetchProvider = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ output: [{ content: [{ type: 'output_text', text: 'Control the center.' }] }] }) })
    const handler = createTeacherHandler({ apiKey: 'test-only-key', verify, fetchProvider })
    const res = response()
    await handler(request({ fen, question: 'Explain the position', messages: [] }), res)
    expect(verify).toHaveBeenCalledWith(fen)
    const options = fetchProvider.mock.calls[0][1]
    expect(options.headers.Authorization).toBe('Bearer test-only-key')
    const payload = JSON.parse(options.body)
    const context = JSON.parse(payload.input.at(-1).content)
    expect(context.legalMoves).toContain('e4')
    expect(context.analysis.bestMove).toBe('e4')
    expect(res.body).toEqual({ answer: 'Control the center.', analysis: context.analysis })
    expect(JSON.stringify(res.body)).not.toContain('test-only-key')
  })
  it('rejects invalid positions, untrusted origins and missing configuration', async () => {
    const verify = vi.fn()
    const handler = createTeacherHandler({ apiKey: 'test-only-key', verify })
    for (const [req, status] of [
      [request({ fen: 'invalid', question: 'Help' }), 400],
      [request({ fen, question: 'Help' }, 'https://untrusted.example'), 403],
      [request({ fen, question: '' }), 400],
    ]) {
      const res = response()
      await handler(req, res)
      expect(res.code).toBe(status)
    }
    expect(verify).not.toHaveBeenCalled()
    const unconfigured = response()
    await createTeacherHandler()(request({ fen, question: 'Help' }), unconfigured)
    expect(unconfigured.code).toBe(503)
  })
  it('limits requests and handles provider failures', async () => {
    const handler = createTeacherHandler({ apiKey: 'test-only-key', verify: async () => ({}), fetchProvider: async () => ({ ok: false }) })
    for (let i = 0; i < 11; i++) {
      const res = response()
      await handler(request({ fen, question: 'Help' }), res)
      expect(res.code).toBe(i === 10 ? 429 : 503)
    }
  })
})
