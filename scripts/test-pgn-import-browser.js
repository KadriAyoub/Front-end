// Optional local acceptance test. Requires Chrome and a Node version with WebSocket.
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createServer } from 'vite'
import { Chess } from 'chess.js'

const chromePath = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const profile = await mkdtemp(join(tmpdir(), 'chess-import-browser-'))
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
let server, chrome, socket
const pending = new Map()
const exceptions = []
let sequence = 0
function check(condition, message) { if (!condition) throw new Error(message) }
async function until(fn, message, timeout = 90000) {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    try { const value = await fn(); if (value) return value } catch { /* Page may be navigating. */ }
    await pause(150)
  }
  throw new Error(message)
}
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)) }, 30000)
    pending.set(id, { resolve, reject, timer })
    socket.send(JSON.stringify({ id, method, params }))
  })
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text)
  return result.result.value
}
const hasText = text => evaluate(`document.body?.innerText.includes(${JSON.stringify(text)})`)
const clickText = text => evaluate(`(() => {
  const element = [...document.querySelectorAll('button, a')].find(e => e.textContent.trim() === ${JSON.stringify(text)});
  if (!element) return false;
  element.click(); return true;
})()`)
async function click(text) {
  check(await clickText(text), `Missing control: ${text}`)
}
async function clickMove(san) {
  check(await evaluate(`(() => {
    const move = [...document.querySelectorAll('button strong')].find(e => e.textContent === ${JSON.stringify(san)});
    if (!move) return false;
    move.closest('button').click(); return true;
  })()`), `Missing move: ${san}`)
}
const boardPieces = () => evaluate(`JSON.stringify([...document.querySelectorAll('[data-piece]')]
  .map(e => [e.id.split('-').at(-1), e.getAttribute('data-piece')]).sort())`)
function expectedPieces(moves) {
  const game = new Chess()
  for (const move of moves) game.move(move)
  return JSON.stringify(game.board().flat().filter(Boolean).map(p => [p.square, p.color + p.type.toUpperCase()]).sort())
}
async function waitForBoard(moves) {
  const expected = expectedPieces(moves)
  await until(async () => await boardPieces() === expected, 'Board did not reach expected position', 5000)
  return expected
}
async function connectBrowser() {
  chrome = spawn(chromePath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-extensions', 'about:blank'])
  const endpoint = await new Promise((resolve, reject) => {
    let output = ''
    const timer = setTimeout(() => reject(new Error('Chrome startup timed out')), 30000)
    chrome.stderr.on('data', chunk => {
      output += chunk.toString()
      const match = output.match(/DevTools listening on (ws:\/\/[^\s]+)/)
      if (match) { clearTimeout(timer); resolve(match[1]) }
    })
    chrome.on('error', error => { clearTimeout(timer); reject(error) })
    chrome.on('exit', code => { clearTimeout(timer); reject(new Error(`Chrome exited ${code}`)) })
  })
  const host = new URL(endpoint).host
  const targets = await (await fetch(`http://${host}/json/list`)).json()
  socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
  socket.onmessage = event => {
    const message = JSON.parse(event.data)
    if (message.id && pending.has(message.id)) {
      const request = pending.get(message.id)
      pending.delete(message.id); clearTimeout(request.timer)
      if (message.error) request.reject(new Error(message.error.message))
      else request.resolve(message.result)
    } else if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.text)
  }
  await send('Page.enable')
  await send('Runtime.enable')
  await send('DOM.enable')
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.reviewWorkerCount = 0;
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(...args) { super(...args); window.reviewWorkerCount++; }
    };` })
}
try {
  server = await createServer({ server: { host: '127.0.0.1', port: 5176, strictPort: true } })
  await server.listen()
  await connectBrowser()
  await send('Page.navigate', { url: 'http://127.0.0.1:5176/import' })
  await until(() => hasText('Load a PGN'), 'Import page did not load')
  const doc = await send('DOM.getDocument')
  const { nodeId } = await send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: 'input[type=file]' })
  await send('DOM.setFileInputFiles', { nodeId, files: [resolve('tests/fixtures/chesscom-style.pgn')] })
  await until(() => hasText('ExampleWhite vs ExampleBlack'), 'Upload preview missing')
  check(await hasText('1520'), 'White rating missing')
  check(await hasText('1498'), 'Black rating missing')
  await click('Analyze & Review Game')
  await until(() => evaluate(`location.pathname.startsWith('/review/') && document.body.innerText.includes('Review summary')`), 'Uploaded review did not finish')
  const reviewUrl = await evaluate('location.href')
  check(await evaluate(`document.querySelectorAll('svg[aria-label="Interactive evaluation graph"] circle').length === 22`), 'Incorrect graph point count')
  check(await hasText('White · Chess Academy accuracy'), 'White accuracy missing')
  check(await hasText('Black · Chess Academy accuracy'), 'Black accuracy missing')
  check(await evaluate(`!!document.querySelector('[aria-label^="Evaluation from White"]')`), 'Evaluation bar missing')
  const viewportResults = []
  for (const [width, height] of [[1920, 1080], [1600, 900], [1440, 900], [1366, 768], [1280, 720]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    await pause(120)
    const result = await evaluate(`(() => {
      const board = document.querySelector('[class*="boardWrap"]');
      const bar = document.querySelector('[aria-label^="Evaluation from White"]');
      const layout = document.querySelector('main > div:last-child');
      const right = layout?.lastElementChild;
      const moveReview = document.querySelector('[class*="moveReview"]')?.getBoundingClientRect();
      const b = board?.getBoundingClientRect(), e = bar?.getBoundingClientRect(), r = right?.getBoundingClientRect();
      const before = b?.top;
      if (right) right.scrollTop = Math.max(0, right.scrollHeight - right.clientHeight);
      return { board: b && { x:b.x,y:b.y,width:b.width,height:b.height,bottom:b.bottom,right:b.right },
        bar:e && {x:e.x,y:e.y,width:e.width,height:e.height,bottom:e.bottom},
        right:r && {x:r.x,y:r.y,width:r.width,height:r.height}, pageOverflow:document.documentElement.scrollHeight > innerHeight + 1,
        moveReview:moveReview && {x:moveReview.x,y:moveReview.y,width:moveReview.width,height:moveReview.height,bottom:moveReview.bottom},
        rightScrollable:right ? right.scrollHeight > right.clientHeight : false,
        boardMoved:Math.abs((board?.getBoundingClientRect().top ?? 0) - before) > 1 };
    })()`)
    viewportResults.push({ width, height, ...result })
  }
  console.log('GAME REVIEW VIEWPORT MEASUREMENTS', JSON.stringify(viewportResults))
  check(viewportResults.every(r => r.board && r.board.bottom <= r.height + 1 && r.board.y >= 0 &&
    !r.pageOverflow && !r.boardMoved && r.rightScrollable && r.bar?.bottom <= r.height + 1),
  'Board fit or independent review scrolling failed at a required desktop viewport')
  await clickMove('Nf3')
  check(await evaluate(`document.querySelector('[aria-current="step"]')?.textContent.includes('Nf3')`), 'Move selection did not synchronize')
  await evaluate(`(() => {
    const graph = document.querySelector('svg[aria-label="Interactive evaluation graph"]');
    const r = graph.getBoundingClientRect();
    graph.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + r.width * (16 + 684) / 1400 }));
  })()`)
  check(await hasText('Position 10 of 20'), 'Graph selection did not navigate')
  await send('Page.reload')
  await until(() => hasText('Review summary'), 'Review did not survive refresh')
  check(await evaluate('window.reviewWorkerCount === 0'), 'Cached review started another worker')
  await send('Page.navigate', { url: 'http://127.0.0.1:5176/games' })
  await until(() => hasText('ExampleWhite vs ExampleBlack'), 'Imported history missing after refresh')
  await send('Page.navigate', { url: reviewUrl })
  await until(() => hasText('Review summary'), 'Saved review did not reopen')
  check(await evaluate('window.reviewWorkerCount === 0'), 'Reopened review started a worker')
  const exited = new Promise(resolve => chrome.once('exit', resolve))
  await send('Browser.close')
  await exited
  socket.close()
  await connectBrowser()
  await send('Page.navigate', { url: reviewUrl })
  await until(() => hasText('Review summary'), 'Review did not survive browser restart')
  check(await evaluate('window.reviewWorkerCount === 0'), 'Browser restart started a worker for cached review')
  await send('Page.navigate', { url: 'http://127.0.0.1:5176/import' })
  await until(() => hasText('Load a PGN'), 'Paste page missing')
  await evaluate(`(() => {
    const field = document.querySelector('#pgn-text');
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field,
      '[Event "Mate test"]\\n[White "Alice"]\\n[Black "Bob"]\\n[Result "0-1"]\\n\\n1. f3 e5 2. g4 Qh4# 0-1');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  })()`)
  await click('Load Game')
  await until(() => hasText('Alice vs Bob'), 'Paste preview missing')
  await click('Analyze & Review Game')
  await until(() => evaluate(`location.pathname.startsWith('/review/') && document.body.innerText.includes('Review summary')`), 'Pasted review did not finish')
  check(await hasText('Qh4#'), 'Mate move missing')
  check(await evaluate(`document.querySelectorAll('svg[aria-label="Interactive evaluation graph"] circle').length === 6`), 'Mate graph count incorrect')
  await clickMove('e5')
  const beforeMistake = await waitForBoard(['f3', 'e5'])
  await clickMove('g4')
  const afterMistake = await waitForBoard(['f3', 'e5', 'g4'])
  check(beforeMistake !== afterMistake, 'Board did not change with move')
  await click('Retry')
  await until(async () => await boardPieces() === beforeMistake, 'Retry did not restore the pre-move board', 5000)
  await click('Return to game')
  await until(async () => await boardPieces() === afterMistake, 'Returning from retry did not restore the game board', 5000)
  await click('Best move')
  check(await hasText('Best move preview'), 'Best move preview missing')
  await click('Return to game')
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))`)
  check(await hasText('Position 4 of 4'), 'Keyboard navigation failed')
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
  await pause(300)
  check(await evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), 'Review overflows mobile viewport')
  await send('Page.navigate', { url: 'http://127.0.0.1:5176/import' })
  await until(() => hasText('Load a PGN'), 'Mobile import missing')
  check(await evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), 'Import overflows mobile viewport')
  check(exceptions.length === 0, `Browser exceptions: ${exceptions.join(', ')}`)
  console.log('PASS: upload, preview, real Stockfish review, graph navigation, refresh, history, browser restart, cache, paste, mate, retry, keyboard and mobile overflow')
} finally {
  socket?.close()
  chrome?.kill()
  await server?.close()
  await pause(500)
  await rm(profile, { recursive: true, force: true })
}
