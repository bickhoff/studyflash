// Small building blocks shared by all pages.
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, LoaderCircle, X } from 'lucide-react'

// Full class names, so that Tailwind finds them.
const VARIANTS = { primary: 'btn-primary', glass: 'btn-glass', danger: 'btn-danger' }

export function Button({ variant = 'glass', className = '', ...props }) {
  return <button type="button" className={`btn ${VARIANTS[variant]} ${className}`} {...props} />
}

export function IconButton({ label, className = '', ...props }) {
  return <Button aria-label={label} title={label} className={`!p-2 ${className}`} {...props} />
}

export function Panel({ as: Tag = 'div', className = '', ...props }) {
  return <Tag className={`panel ${className}`} {...props} />
}

export function Spinner({ label = 'Lädt …' }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-24 text-white/80">
      <LoaderCircle className="h-8 w-8 animate-spin" />
      {label}
    </div>
  )
}

/** Shows a spinner or the error of a useAsync() state, otherwise the data. */
export function LoadState({ state, children }) {
  if (state.loading) return <Spinner />
  if (state.error) {
    return (
      <Panel className="mx-auto mt-24 max-w-md p-6 text-center">
        <p className="mb-4">{state.error.message}</p>
        <Button variant="primary" onClick={state.reload}>
          Erneut versuchen
        </Button>
      </Panel>
    )
  }
  return children(state.data)
}

export function ProgressBar({ value, label }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 overflow-hidden rounded-full bg-white/15"
    >
      <div
        className="h-full rounded-full bg-emerald-400 transition-all"
        style={{ width: `${value}%` }}
      />
    </div>
  )
}

export function Stat({ label, value }) {
  return (
    <Panel className="p-4 text-center">
      <div className="text-3xl font-semibold">{value}</div>
      <div className="mt-1 text-sm text-white/70">{label}</div>
    </Panel>
  )
}

export function PageHeader({ title, subtitle, back, actions }) {
  return (
    <header className="mb-6 flex flex-wrap items-center gap-3">
      {back && (
        <a href={back} className="btn btn-glass !p-2" aria-label="Zurück" title="Zurück">
          <ArrowLeft className="h-5 w-5" />
        </a>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-2xl font-bold">{title}</h1>
        {subtitle && <p className="truncate text-sm text-white/70">{subtitle}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </header>
  )
}

/** A native <dialog>: traps focus and closes with Escape. */
export function Modal({ title, onClose, className = '', children }) {
  const ref = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={`modal ${className}`}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="truncate text-lg font-semibold">{title}</h2>
        <IconButton label="Schließen" onClick={onClose}>
          <X className="h-5 w-5" />
        </IconButton>
      </div>
      {children}
    </dialog>
  )
}

export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onClose }) {
  const [error, setError] = useState('')

  const confirm = async () => {
    setError('')
    try {
      await onConfirm()
      onClose()
    } catch (failure) {
      setError(failure.message)
    }
  }

  return (
    <Modal title={title} onClose={onClose} className="max-w-md">
      <p className="mb-6 text-white/80">{message}</p>
      {error && (
        <p role="alert" className="mb-4 text-red-300">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button onClick={onClose}>Abbrechen</Button>
        <Button variant="danger" onClick={confirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}
