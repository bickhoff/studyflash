// Guided setup: connects StudyFlash to your own Supabase project.
// Run with "npm run setup". The secret key is used once to create your account
// and is never written to disk.
import { readFile, writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'
import { createClient } from '@supabase/supabase-js'
import { createDemoContent, DEMO_MODULE } from '../src/data/demoContent.js'
import { createSupabaseStore } from '../src/data/supabaseStore.js'
import { isSecretKey } from '../src/lib/keys.js'

const ENV_FILE = '.env.local'
const TABLES = ['modules', 'module_pdfs', 'cards', 'progress', 'reviews', 'study_days']
const CLIENT_OPTIONS = { auth: { persistSession: false, autoRefreshToken: false } }

// Terminal input ------------------------------------------------------------

let muted = false
const output = new Writable({
  write(chunk, encoding, done) {
    if (!muted) process.stdout.write(chunk, encoding)
    done()
  },
})
const terminal = createInterface({
  input: process.stdin,
  output,
  terminal: Boolean(process.stdin.isTTY),
})
const lines = terminal[Symbol.asyncIterator]()

async function ask(question, { hidden = false } = {}) {
  if (process.stdin.isTTY) {
    // Lets readline redraw the question while the line is being edited.
    terminal.setPrompt(`${question} `)
    terminal.prompt()
  } else {
    // Piped input: the interface may already be closed while lines are buffered.
    process.stdout.write(`${question} `)
  }
  muted = hidden
  const { value, done } = await lines.next()
  muted = false
  if (hidden) process.stdout.write('\n')
  if (done) throw new Error('Eingabe abgebrochen.')
  return value.trim()
}

const confirm = async (question) => !/^n/i.test(await ask(`${question} [J/n]`))
const say = (text = '') => console.log(text)
const step = (title) => say(`\n\x1b[1m${title}\x1b[0m`)

// Steps ------------------------------------------------------------------------

async function readEnvFile() {
  try {
    const text = await readFile(ENV_FILE, 'utf8')
    return Object.fromEntries(
      text
        .split('\n')
        .filter((line) => line.includes('=') && !line.startsWith('#'))
        .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1).trim()]),
    )
  } catch (error) {
    if (error.code === 'ENOENT') return {}
    throw error
  }
}

/** Returns the settings of the auth server, or throws with a readable reason. */
async function fetchAuthSettings(url, key) {
  const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
  if (!response.ok) throw new Error(`Der Server lehnt den Schlüssel ab (${response.status}).`)
  return response.json()
}

async function askProject() {
  step('1. Projekt verbinden')
  say('Lege auf https://supabase.com ein Projekt an (kostenlos genügt).')
  say('URL und Schlüssel findest du unter „Connect“ bzw. „Project Settings → API Keys“.')

  const saved = await readEnvFile()
  if (saved.VITE_SUPABASE_URL && saved.VITE_SUPABASE_PUBLISHABLE_KEY) {
    if (await confirm(`${ENV_FILE} enthält schon ${saved.VITE_SUPABASE_URL}. Verwenden?`)) {
      const url = saved.VITE_SUPABASE_URL
      return { url, key: saved.VITE_SUPABASE_PUBLISHABLE_KEY }
    }
  }

  for (;;) {
    try {
      const url = new URL(await ask('Project URL:')).origin
      const key = await ask('Publishable key (sb_publishable_…):')
      if (isSecretKey(key)) {
        say('Das ist ein geheimer Schlüssel. Hier gehört der „publishable“ Schlüssel hin.')
        continue
      }
      await fetchAuthSettings(url, key)
      return { url, key }
    } catch (error) {
      if (error.message === 'Eingabe abgebrochen.') throw error
      say(`Keine Verbindung: ${error.message}`)
    }
  }
}

/** Adds values to the env file and keeps the ones that are already there. */
async function writeEnvFile(values) {
  const merged = { ...(await readEnvFile()), ...values }
  const content = Object.entries(merged)
    .map(([name, value]) => `${name}=${value}\n`)
    .join('')
  await writeFile(ENV_FILE, content, { mode: 0o600 })
  say(`✓ ${ENV_FILE} geschrieben (wird nicht mit eingecheckt).`)
}

async function inspectTables({ url, key }) {
  const missing = []
  const open = []
  for (const table of TABLES) {
    const response = await fetch(`${url}/rest/v1/${table}?select=*&limit=1`, {
      headers: { apikey: key },
    })
    if (response.ok) {
      open.push(table)
    } else {
      const { code } = await response.json().catch(() => ({}))
      if (code === 'PGRST205' || code === '42P01') missing.push(table)
      // Anything else means: the table exists and visitors may not read it.
    }
  }
  return { missing, open }
}

async function setUpDatabase(project) {
  step('2. Datenbank einrichten')
  say('Öffne in Supabase den „SQL Editor“, füge den ganzen Inhalt von')
  say('supabase/schema.sql ein und klicke auf „Run“.')

  for (;;) {
    await ask('Fertig? Dann Enter.')
    const { missing, open } = await inspectTables(project)
    if (missing.length === 0 && open.length === 0) break
    if (missing.length) say(`Diese Tabellen fehlen noch: ${missing.join(', ')}`)
    if (open.length) {
      say(`Ohne Anmeldung lesbar: ${open.join(', ')}. Führe schema.sql vollständig aus.`)
    }
  }
  say('✓ Tabellen vorhanden und ohne Anmeldung gesperrt.')
}

async function createAccount({ url, key }) {
  step('3. Konto anlegen')
  if (!(await confirm('Jetzt ein Konto anlegen?'))) return

  say('Dafür wird einmalig der geheime Schlüssel (sb_secret_…) gebraucht.')
  say('Er wird nicht angezeigt und nicht gespeichert.')
  const secret = await ask('Secret key:', { hidden: true })
  if (!isSecretKey(secret)) {
    say('Das ist kein geheimer Schlüssel. Konto übersprungen.')
    return
  }

  const email = await ask('E-Mail:')
  let password = ''
  while (password.length < 8) password = await ask('Passwort (mind. 8 Zeichen):', { hidden: true })
  const name = (await ask('Anzeigename:')) || email.split('@')[0]

  const admin = createClient(url, secret, CLIENT_OPTIONS)
  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: name },
  })
  if (error && error.code !== 'email_exists') {
    say(`Konto konnte nicht angelegt werden: ${error.message}`)
    return
  }
  say(error ? 'Dieses Konto gibt es schon.' : '✓ Konto angelegt.')

  if (!(await confirm('Beispielmodul in dieses Konto laden?'))) return
  const client = createClient(url, key, CLIENT_OPTIONS)
  const login = await client.auth.signInWithPassword({ email, password })
  if (login.error) {
    say(`Anmeldung fehlgeschlagen: ${login.error.message}`)
    return
  }
  const store = createSupabaseStore(client, login.data.user.id)
  await store.saveModule(DEMO_MODULE, createDemoContent())
  say('✓ Beispielmodul geladen.')
}

async function closeSignUps({ url, key }) {
  step('4. Registrierung sperren')
  for (;;) {
    const settings = await fetchAuthSettings(url, key)
    if (settings.disable_signup) break
    say('Zurzeit kann sich jeder, der deine Seite kennt, selbst ein Konto anlegen.')
    say('Schalte in Supabase unter „Authentication → Sign In / Providers“ die Option')
    say('„Allow new users to sign up“ aus.')
    if (!(await confirm('Erneut prüfen?'))) {
      say('Übersprungen. Die Daten anderer bleiben getrennt, neue Konten sind aber möglich.')
      return
    }
  }
  say('✓ Registrierung ist gesperrt.')
}

async function setUpPhotos() {
  step('5. Fotos auf den Karten (optional)')
  if ((await readEnvFile()).UNSPLASH_ACCESS_KEY) {
    say(`✓ Der Unsplash-Schlüssel steht schon in ${ENV_FILE}.`)
    return
  }
  say('Mit einem kostenlosen Schlüssel von https://unsplash.com/developers zeigen auch')
  say('deine eigenen Karten passende Fotos.')
  const key = await ask('Access Key (leer lassen zum Überspringen):', { hidden: true })
  if (key) await writeEnvFile({ UNSPLASH_ACCESS_KEY: key })
}

try {
  say('StudyFlash einrichten. Abbrechen jederzeit mit Strg+C.')
  const project = await askProject()
  await writeEnvFile({
    VITE_SUPABASE_URL: project.url,
    VITE_SUPABASE_PUBLISHABLE_KEY: project.key,
  })
  await setUpDatabase(project)
  await createAccount(project)
  await closeSignUps(project)
  await setUpPhotos()

  step('Fertig')
  say('Lokal starten:  npm run dev')
  say('Online stellen: beim Hoster dieselben Variablen wie in .env.local eintragen.')
} catch (error) {
  say(`\n${error.message}`)
  process.exitCode = 1
} finally {
  terminal.close()
}
