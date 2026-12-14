import { FileText, Trash2, Upload } from 'lucide-react'
import { IconButton } from '../ui.jsx'

const MAX_BYTES = 50 * 1024 * 1024

export default function PdfPicker({ stored, files, onRemoveStored, onChangeFiles, onError }) {
  const add = (event) => {
    const picked = [...event.target.files]
    event.target.value = ''

    const tooLarge = picked.find((file) => file.size > MAX_BYTES)
    onError(tooLarge ? `„${tooLarge.name}“ ist größer als 50 MB.` : '')

    const accepted = picked.filter((file) => file.size <= MAX_BYTES)
    const names = new Set(accepted.map((file) => file.name))
    onChangeFiles([...files.filter((file) => !names.has(file.name)), ...accepted])
  }

  const entries = [
    ...stored.map((pdf) => ({ key: pdf.id, name: pdf.name, remove: () => onRemoveStored(pdf.id) })),
    ...files.map((file) => ({
      key: `new-${file.name}`,
      name: `${file.name} (neu)`,
      remove: () => onChangeFiles(files.filter((other) => other !== file)),
    })),
  ]

  return (
    <>
      <ul className="space-y-2">
        {entries.map(({ key, name, remove }) => (
          <li key={key} className="flex items-center gap-3 rounded-xl bg-black/25 px-3 py-2">
            <FileText aria-hidden className="h-4 w-4 flex-none" />
            <span className="min-w-0 flex-1 truncate">{name}</span>
            <IconButton label={`${name} entfernen`} onClick={remove}>
              <Trash2 className="h-4 w-4" />
            </IconButton>
          </li>
        ))}
      </ul>
      <label className="btn btn-glass mt-3 w-full cursor-pointer border-dashed !py-4">
        <Upload className="h-5 w-5" />
        Folien als PDF auswählen
        <input type="file" accept="application/pdf" multiple className="sr-only" onChange={add} />
      </label>
    </>
  )
}
