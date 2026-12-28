import express from 'express'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createTeacherHandler } from './teacher.js'

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '16kb' }))
const apiKey = process.env.OPENAI_API_KEY?.trim()
app.get('/api/teacher/status', (_req, res) => res.json({ configured: Boolean(apiKey) }))
app.post('/api/teacher/chat', createTeacherHandler({
  apiKey,
  model: process.env.OPENAI_MODEL,
  allowedHosts: (process.env.TEACHER_ALLOWED_HOSTS || 'localhost,127.0.0.1').split(',').map(s => s.trim()),
}))
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }))
app.use((error, _req, res, _next) => {
  res.status(error.status === 413 ? 413 : 400).json({ error: 'Invalid request.' })
})
if (process.env.NODE_ENV === 'production' && existsSync(resolve('dist'))) {
  app.use(express.static(resolve('dist')))
  app.get('/{*path}', (_req, res) => res.sendFile(resolve('dist/index.html')))
}
const port = Number(process.env.TEACHER_PORT || 3001)
app.listen(port, process.env.TEACHER_HOST || '127.0.0.1', error => {
  if (error) {
    console.error(`Teacher server could not listen on port ${port}: ${error.message}`)
    process.exitCode = 1
    return
  }
  console.log(`Teacher server listening on port ${port}`)
})
