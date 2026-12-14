import { useState } from 'react'
import { FileText, Sparkles, Upload } from 'lucide-react'
import { Button, Panel } from '../components/ui.jsx'
import { useSession } from '../session/sessionContext.js'

const STEPS = [
  [Upload, 'Lade deine Vorlesungsfolien als PDF hoch.'],
  [Sparkles, 'Lass eine KI daraus Karteikarten schreiben.'],
  [FileText, 'Öffne beim Lernen zu jeder Frage die Originalfolie.'],
]

function LoginForm() {
  const { signIn } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await signIn(email, password)
    } catch (failure) {
      setError(failure.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-3 border-t border-white/15 pt-6">
      <input
        className="input"
        type="email"
        placeholder="E-Mail"
        aria-label="E-Mail"
        autoComplete="username"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <input
        className="input"
        type="password"
        placeholder="Passwort"
        aria-label="Passwort"
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? 'Anmelden …' : 'Anmelden'}
      </Button>
    </form>
  )
}

export default function Landing() {
  const { startDemo, canSignIn } = useSession()

  return (
    <main className="flex min-h-[90vh] items-center justify-center">
      <Panel className="w-full max-w-md p-8">
        <img src="/icon-192.png" alt="" className="mx-auto mb-4 h-24 w-24 rounded-2xl" />
        <h1 className="text-center text-3xl font-bold">StudyFlash</h1>
        <p className="mt-2 text-center text-white/70">Karteikarten aus deinen Vorlesungsfolien</p>
        <ol className="my-6 space-y-3 text-sm">
          {STEPS.map(([Icon, text]) => (
            <li key={text} className="flex items-start gap-3">
              <Icon aria-hidden className="h-5 w-5 flex-none text-blue-300" />
              {text}
            </li>
          ))}
        </ol>
        <p className="mb-6 text-center text-xs text-white/60">
          Mit verteilter Wiederholung, Statistik und Offline-Lernen.
        </p>
        <Button variant="primary" className="w-full !py-3" onClick={startDemo}>
          Demo ausprobieren
        </Button>
        <p className="mt-2 text-center text-xs text-white/60">
          Ohne Konto. Die Daten bleiben in deinem Browser.
        </p>
        {canSignIn && <LoginForm />}
      </Panel>
    </main>
  )
}
