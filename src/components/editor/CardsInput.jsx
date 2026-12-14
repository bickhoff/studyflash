import { useState } from 'react'
import { Copy } from 'lucide-react'
import { PROMPTS } from '../../lib/prompts.js'
import { Button } from '../ui.jsx'

const PROMPT_CHOICES = [
  ['classic', 'Prompt mit Seitenzahlen'],
  ['smart', 'Prompt mit Folientext (Seite wird gesucht)'],
]

export default function CardsInput({ value, onChange }) {
  const [message, setMessage] = useState('')

  const copy = async (mode) => {
    try {
      await navigator.clipboard.writeText(PROMPTS[mode])
      setMessage('Prompt kopiert. Füge ihn mit deinen Unterlagen bei einem KI-Assistenten ein.')
    } catch {
      setMessage('Kopieren nicht möglich. Öffne den Prompt unten und kopiere ihn von Hand.')
    }
  }

  return (
    <>
      <p className="mb-3 text-sm text-white/70">
        Gib den Prompt zusammen mit denselben PDFs an einen KI-Assistenten und füge die Antwort
        hier ein. Mehrere Antworten hintereinander sind möglich.
      </p>
      <div className="flex flex-wrap gap-2">
        {PROMPT_CHOICES.map(([mode, label]) => (
          <Button key={mode} onClick={() => copy(mode)}>
            <Copy className="h-4 w-4" />
            {label}
          </Button>
        ))}
      </div>
      <p role="status" className="my-2 min-h-5 text-sm text-emerald-300">
        {message}
      </p>
      <details className="mb-3 text-sm">
        <summary className="cursor-pointer text-white/70">Prompt ansehen</summary>
        <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-black/30 p-3">
          {PROMPTS.classic}
        </pre>
      </details>
      <textarea
        className="input h-56 font-mono text-xs"
        aria-label="Karten als JSON"
        spellCheck={false}
        placeholder='{"flashcards": [{"front": "Frage", "back": "Antwort", "sourceFile": "datei.pdf", "sourcePage": 1}]}'
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </>
  )
}
