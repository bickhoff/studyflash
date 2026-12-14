import { useState } from 'react'
import { updateSettings, useSettings } from '../lib/settings.js'
import { useSession } from '../session/sessionContext.js'
import { Button, Modal } from './ui.jsx'

function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2">
      {label}
      <input
        type="checkbox"
        className="h-5 w-5 accent-blue-500"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  )
}

function AccountForm() {
  const { user, updateAccount } = useSession()
  const [name, setName] = useState(user.name)
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  const save = async (changes, success) => {
    try {
      await updateAccount(changes)
      setMessage(success)
      setPassword('')
    } catch (error) {
      setMessage(error.message)
    }
  }

  return (
    <div className="mt-4 space-y-3 border-t border-white/15 pt-4">
      <p className="text-sm text-white/70">Angemeldet als {user.email}</p>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          save({ name: name.trim() }, 'Name gespeichert.')
        }}
      >
        <input
          className="input"
          aria-label="Anzeigename"
          value={name}
          required
          onChange={(event) => setName(event.target.value)}
        />
        <Button type="submit">Speichern</Button>
      </form>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          save({ password }, 'Passwort geändert.')
        }}
      >
        <input
          className="input"
          type="password"
          aria-label="Neues Passwort"
          placeholder="Neues Passwort"
          autoComplete="new-password"
          minLength={8}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit">Ändern</Button>
      </form>
      <p role="status" className="min-h-5 text-sm text-emerald-300">
        {message}
      </p>
    </div>
  )
}

export default function SettingsDialog({ onClose }) {
  const { isDemo, resetDemo } = useSession()
  const settings = useSettings()

  return (
    <Modal title="Einstellungen" onClose={onClose} className="w-full max-w-md">
      <Toggle
        label="Animationen beim Bewerten"
        checked={settings.animations}
        onChange={(animations) => updateSettings({ animations })}
      />
      <Toggle
        label="Fotos auf den Karten"
        checked={settings.photos}
        onChange={(photos) => updateSettings({ photos })}
      />
      <Toggle
        label="Dunklerer Hintergrund"
        checked={settings.darkBackground}
        onChange={(darkBackground) => updateSettings({ darkBackground })}
      />
      {isDemo ? (
        <div className="mt-4 border-t border-white/15 pt-4">
          <p className="mb-3 text-sm text-white/70">
            Stellt das Beispielmodul wieder her. Eigene Module der Demo werden gelöscht.
          </p>
          <Button variant="danger" onClick={resetDemo}>
            Demo zurücksetzen
          </Button>
        </div>
      ) : (
        <AccountForm />
      )}
    </Modal>
  )
}
