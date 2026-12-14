// Runs the setup assistant against a fake Supabase server.
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const SCRIPT = fileURLToPath(new URL('../scripts/setup.mjs', import.meta.url))
const PUBLISHABLE = 'sb_publishable_test'
const SECRET = 'sb_secret_test'

let server
let url
let folder
let requests
let settings

beforeEach(async () => {
  requests = []
  settings = { disable_signup: true }
  server = createServer(async (request, response) => {
    let body = ''
    for await (const chunk of request) body += chunk
    requests.push({ path: request.url, key: request.headers.apikey, body })

    const send = (status, data) => {
      response.writeHead(status, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify(data))
    }
    if (request.url.startsWith('/auth/v1/settings')) return send(200, settings)
    if (request.url.startsWith('/auth/v1/admin/users')) return send(200, { id: 'u1' })
    // Existing tables are closed to visitors.
    return send(401, { code: '42501', message: 'permission denied' })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  url = `http://127.0.0.1:${server.address().port}`
  folder = await mkdtemp(join(tmpdir(), 'studyflash-setup-'))
})

afterEach(async () => {
  server.close()
  await rm(folder, { recursive: true, force: true })
})

function runSetup(answers) {
  const child = spawn(process.execPath, [SCRIPT], { cwd: folder })
  let output = ''
  child.stdout.on('data', (chunk) => (output += chunk))
  child.stderr.on('data', (chunk) => (output += chunk))
  child.stdin.end(answers.join('\n') + '\n')
  return new Promise((resolve) => child.on('close', (code) => resolve({ code, output })))
}

describe('npm run setup', () => {
  it('writes the public values and creates an account without storing the secret', async () => {
    const answers = [url, PUBLISHABLE, '', 'j', SECRET, 'a@example.com', 'test-password-1', 'Alex', 'n', '']
    const { code, output } = await runSetup(answers)

    expect(code, output).toBe(0)
    const env = await readFile(join(folder, '.env.local'), 'utf8')
    expect(env).toBe(`VITE_SUPABASE_URL=${url}\nVITE_SUPABASE_PUBLISHABLE_KEY=${PUBLISHABLE}\n`)
    expect(output).not.toContain(SECRET)
    expect(output).not.toContain('test-password-1')

    const created = requests.find((r) => r.path.startsWith('/auth/v1/admin/users'))
    expect(created.key).toBe(SECRET)
    expect(JSON.parse(created.body)).toMatchObject({ email: 'a@example.com', email_confirm: true })
    expect(output).toContain('Registrierung ist gesperrt')
  })

  it('refuses a secret key where the publishable key belongs', async () => {
    const { output } = await runSetup([url, SECRET, url, PUBLISHABLE, '', 'n', ''])

    expect(output).toContain('geheimer Schlüssel')
    expect(await readFile(join(folder, '.env.local'), 'utf8')).not.toContain(SECRET)
    expect(requests.some((r) => r.key === SECRET)).toBe(false)
  })

  it('stores the photo key without showing it, and keeps it on the next run', async () => {
    const answers = [url, PUBLISHABLE, '', 'n', 'unsplash-test-key']
    const { code, output } = await runSetup(answers)
    expect(code, output).toBe(0)
    expect(output).not.toContain('unsplash-test-key')

    const again = await runSetup(['j', '', 'n'])
    expect(again.code, again.output).toBe(0)
    const env = await readFile(join(folder, '.env.local'), 'utf8')
    expect(env).toContain('UNSPLASH_ACCESS_KEY=unsplash-test-key\n')
    expect(env).toContain(`VITE_SUPABASE_URL=${url}\n`)
  })

  it('warns while public sign-up is still enabled', async () => {
    settings.disable_signup = false
    const { output } = await runSetup([url, PUBLISHABLE, '', 'n', 'n', ''])

    expect(output).toContain('kann sich jeder')
    expect(output).toContain('Übersprungen')
  })
})
