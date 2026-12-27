import { createServer } from 'vite'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const server = await createServer({
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  plugins: [{
    name: 'local-review-audit-report',
    configureServer(vite) {
      vite.middlewares.use('/__review-audit/report', async (req, res) => {
        if (req.method !== 'POST' || req.headers.origin !== 'http://127.0.0.1:5174') {
          res.statusCode = 403; res.end('Forbidden'); return
        }
        let body = ''
        for await (const chunk of req) {
          body += chunk
          if (body.length > 1000000) { res.statusCode = 413; res.end(); return }
        }
        try {
          const report = JSON.parse(body)
          await writeFile(resolve('docs/review-audit-results.json'), JSON.stringify(report, null, 2) + '\n')
          res.setHeader('Content-Type', 'application/json'); res.end('{"saved":true}')
        } catch { res.statusCode = 400; res.end('Invalid report') }
      })
    },
  }],
})
await server.listen()
console.log('Review audit at http://127.0.0.1:5174/tests/audit/review.html')
