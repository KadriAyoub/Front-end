// Parse main-line SAN with chess.js while retaining the original PGN for archival.
import { Chess } from 'chess.js'

export const MAX_PGN_BYTES = 5 * 1024 * 1024
export class PgnImportError extends Error {
  constructor(message, text, offset = 0) {
    const preceding = text.slice(0, offset)
    const line = preceding.split('\n').length
    const column = offset - preceding.lastIndexOf('\n')
    super(`${message} (line ${line}, column ${column}).`)
    this.name = 'PgnImportError'
    this.line = line
    this.column = column
  }
}
function tokenize(text) {
  const tokens = []
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0
  function fail(message, at = i) { throw new PgnImportError(message, text, at) }
  while (i < text.length) {
    const start = i, c = text[i]
    if (/\s/.test(c)) { i++; continue }
    if (c === '%' && (i === 0 || text[i - 1] === '\n')) {
      while (i < text.length && text[i] !== '\n') i++
      tokens.push({ kind: 'comment', start, end: i }); continue
    }
    if (c === ';') {
      while (i < text.length && text[i] !== '\n') i++
      tokens.push({ kind: 'comment', start, end: i }); continue
    }
    if (c === '{') {
      const end = text.indexOf('}', i + 1)
      if (end < 0) fail('Unclosed PGN comment')
      i = end + 1; tokens.push({ kind: 'comment', start, end: i }); continue
    }
    if (c === '[') {
      const match = text.slice(i).match(/^\[([A-Za-z0-9_]+)\s+"((?:\\.|[^"\\])*)"\s*\]/)
      if (!match) fail('Invalid PGN header')
      i += match[0].length
      tokens.push({ kind: 'tag', name: match[1], value: match[2].replace(/\\(["\\])/g, '$1'), start, end: i }); continue
    }
    if (c === '(' || c === ')') {
      i++; tokens.push({ kind: c, start, end: i }); continue
    }
    if (c === '$') {
      const match = text.slice(i).match(/^\$\d+/)
      if (!match) fail('Invalid numeric annotation')
      i += match[0].length; tokens.push({ kind: 'annotation', start, end: i }); continue
    }
    if (']}'.includes(c)) fail('Unexpected PGN delimiter')
    while (i < text.length && !/[\s{}();[\]$]/.test(text[i])) i++
    if (i === start) fail('Unexpected PGN character')
    tokens.push({ kind: 'word', value: text.slice(start, i), start, end: i })
  }
  return tokens
}
function metadata(headers, result, plies) {
  const rating = value => /^\d+$/.test(value || '') ? Number(value) : null
  return {
    white: headers.White && headers.White !== '?' ? headers.White : 'Unknown White',
    black: headers.Black && headers.Black !== '?' ? headers.Black : 'Unknown Black',
    whiteRating: rating(headers.WhiteElo), blackRating: rating(headers.BlackElo),
    date: headers.Date || null, event: headers.Event || null, site: headers.Site || null,
    opening: headers.Opening || headers.ECO || null, eco: headers.ECO || null,
    result, plies, moves: Math.ceil(plies / 2),
  }
}
export function parsePgnGames(input) {
  if (typeof input !== 'string' || !input.trim()) throw new PgnImportError('Enter or upload a PGN first', input || '')
  if (new TextEncoder().encode(input).length > MAX_PGN_BYTES) throw new PgnImportError('PGN exceeds the 5 MB limit', input)
  const tokens = tokenize(input), games = []
  let current = null, variation = 0
  const fail = (message, at) => { throw new PgnImportError(`Game ${games.length + 1} · ${message}`, input, at) }
  function begin(start) { return { start, headers: {}, history: [], game: null, result: null, ended: false, pendingNumber: false } }
  function startBoard(at) {
    if (current.game) return
    const h = current.headers
    if (h.SetUp === '1' && !h.FEN) fail('SetUp requires a FEN header', at)
    if (h.FEN && h.SetUp !== '1') fail('FEN requires SetUp "1"', at)
    try { current.game = h.FEN ? new Chess(h.FEN) : new Chess() }
    catch { fail('Invalid starting FEN', at) }
    current.initialFen = current.game.fen()
  }
  function finish(end) {
    if (!current) return
    if (current.pendingNumber) fail('Move number has no following move', end)
    if (!current.history.length) fail('No moves found', current.start)
    if (variation) fail('Unclosed variation', end)
    const headerResult = current.headers.Result
    if (headerResult && !['1-0', '0-1', '1/2-1/2', '*'].includes(headerResult)) fail('Invalid Result header', current.start)
    if (headerResult && current.result && headerResult !== current.result) fail('Result header disagrees with the movetext result', current.start)
    const result = current.result || headerResult || '*'
    const complete = Boolean(current.result && current.result !== '*')
    if (current.game.isCheckmate() && complete) {
      const expected = current.game.turn() === 'w' ? '0-1' : '1-0'
      if (result !== expected) fail('Result disagrees with the checkmate position', end)
    }
    if (complete && (current.game.isStalemate() || current.game.isInsufficientMaterial()) && result !== '1/2-1/2') {
      fail('Result disagrees with the drawn terminal position', end)
    }
    const pgn = input.slice(current.start, end).trim()
    games.push({ pgn, headers: current.headers, initialFen: current.initialFen, history: current.history,
      result, complete, metadata: metadata(current.headers, result, current.history.length) })
    current = null
  }
  for (const token of tokens) {
    if (token.kind === 'comment') { if (!current) current = begin(token.start); continue }
    if (current?.ended && !variation && token.kind !== 'annotation') finish(token.start)
    if (!current) current = begin(token.start)
    if (token.kind === '(') { variation++; continue }
    if (token.kind === ')') {
      if (!variation) fail('Unexpected closing variation', token.start)
      variation--; continue
    }
    if (variation) continue
    if (token.kind === 'tag') {
      if (current.history.length || current.game) finish(token.start)
      if (!current) current = begin(token.start)
      if (Object.hasOwn(current.headers, token.name)) fail(`Duplicate ${token.name} header`, token.start)
      current.headers[token.name] = token.value
      continue
    }
    if (token.kind === 'annotation') continue
    let word = token.value
    if (['1-0', '0-1', '1/2-1/2', '*'].includes(word)) {
      if (current.pendingNumber) fail('Move number has no following move', token.start)
      current.result = word; current.ended = true; continue
    }
    const number = word.match(/^\d+\.(?:\.\.)?/)
    if (number) {
      if (current.pendingNumber) fail('Move number has no following move', token.start)
      startBoard(token.start)
      const expectedNumber = Number(current.game.fen().split(' ')[5])
      const numberedSide = number[0].endsWith('...') ? 'b' : 'w'
      if (Number.parseInt(number[0], 10) !== expectedNumber || numberedSide !== current.game.turn()) {
        fail(`Move number does not match the position; expected ${expectedNumber}${current.game.turn() === 'w' ? '.' : '...'}`, token.start)
      }
      current.pendingNumber = true
      word = word.slice(number[0].length)
      if (!word) continue
    }
    if (/^[!?]+$/.test(word) || word === '...') continue
    if (/^e\.?p\.?$/i.test(word) && current.history.at(-1)?.flags.includes('e')) continue
    startBoard(token.start)
    if (current.game.isCheckmate() || current.game.isStalemate()) fail('Move follows a terminal position', token.start)
    const san = word.replace(/[!?]+$/, '').replace(/^0-0-0/, 'O-O-O').replace(/^0-0/, 'O-O')
    try {
      const move = current.game.move(san, { strict: true })
      if (!move) throw new Error('Invalid move')
      current.history.push(move)
      current.pendingNumber = false
    } catch {
      const offset = token.start + (number?.[0].length || 0)
      fail(`Illegal or unrecognized move "${word.slice(0, 32)}" after ${current.history.length} plies`, offset)
    }
  }
  if (variation) fail('Unclosed variation', input.length)
  finish(input.length)
  if (!games.length) throw new PgnImportError('No games found', input)
  return games
}
export function resultLabel(result, complete) {
  if (!complete) return 'Incomplete · unfinished PGN'
  return { '1-0': 'White wins', '0-1': 'Black wins', '1/2-1/2': 'Draw' }[result] || 'Incomplete · unfinished PGN'
}
