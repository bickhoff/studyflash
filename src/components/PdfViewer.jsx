import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, ZoomIn, ZoomOut } from 'lucide-react'
import { openPdf } from '../lib/pdf.js'
import { useAsync } from '../lib/useAsync.js'
import { useSession } from '../session/sessionContext.js'
import { IconButton, LoadState, Modal } from './ui.jsx'

/** Draws one page, as wide as the container times the zoom factor. */
function PdfPage({ document, pageNumber, zoom }) {
  const containerRef = useRef(null)
  const canvasRef = useRef(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(containerRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!width) return
    let task
    let cancelled = false

    document.getPage(pageNumber).then((page) => {
      if (cancelled) return
      const natural = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: (width / natural.width) * zoom })
      const ratio = window.devicePixelRatio || 1
      const canvas = canvasRef.current
      canvas.width = Math.floor(viewport.width * ratio)
      canvas.height = Math.floor(viewport.height * ratio)
      canvas.style.width = `${viewport.width}px`
      canvas.style.height = `${viewport.height}px`
      task = page.render({ canvas, viewport, transform: [ratio, 0, 0, ratio, 0, 0] })
      // Rejects when a newer render cancels this one.
      task.promise.catch(() => {})
    })

    return () => {
      cancelled = true
      task?.cancel()
    }
  }, [document, pageNumber, zoom, width])

  return (
    <div ref={containerRef} className="max-h-[70vh] overflow-auto rounded-lg bg-black/30">
      <canvas ref={canvasRef} className="mx-auto block" />
    </div>
  )
}

function Pages({ blob, document, fileName, startPage }) {
  const total = document.numPages
  const [pageNumber, setPageNumber] = useState(Math.min(Math.max(startPage ?? 1, 1), total))
  const [zoom, setZoom] = useState(1)

  const turn = (step) => setPageNumber((n) => Math.min(Math.max(n + step, 1), total))

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'ArrowLeft') turn(-1)
      if (event.key === 'ArrowRight') turn(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const download = () => {
    const link = window.document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = fileName
    link.click()
    URL.revokeObjectURL(link.href)
  }

  return (
    <>
      <PdfPage document={document} pageNumber={pageNumber} zoom={zoom} />
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <IconButton label="Vorherige Seite" disabled={pageNumber === 1} onClick={() => turn(-1)}>
          <ChevronLeft className="h-5 w-5" />
        </IconButton>
        <span className="min-w-28 text-center text-sm">
          Seite {pageNumber} von {total}
        </span>
        <IconButton label="Nächste Seite" disabled={pageNumber === total} onClick={() => turn(1)}>
          <ChevronRight className="h-5 w-5" />
        </IconButton>
        <span className="mx-2 h-6 w-px bg-white/20" />
        <IconButton label="Verkleinern" disabled={zoom <= 0.5} onClick={() => setZoom(zoom - 0.25)}>
          <ZoomOut className="h-5 w-5" />
        </IconButton>
        <IconButton label="Vergrößern" disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.25)}>
          <ZoomIn className="h-5 w-5" />
        </IconButton>
        <IconButton label="PDF herunterladen" onClick={download}>
          <Download className="h-5 w-5" />
        </IconButton>
      </div>
    </>
  )
}

export default function PdfViewer({ moduleId, fileName, page, onClose }) {
  const { store } = useSession()

  const load = useCallback(async () => {
    const blob = await store.getPdf(moduleId, fileName)
    if (!blob) throw new Error(`Zu diesem Modul wurde keine Datei „${fileName}“ hochgeladen.`)
    return { blob, document: await openPdf(blob) }
  }, [store, moduleId, fileName])

  const state = useAsync(load)

  useEffect(() => () => void state.data?.document.loadingTask.destroy(), [state.data])

  return (
    <Modal title={fileName} onClose={onClose} className="w-full max-w-4xl">
      <LoadState state={state}>
        {(data) => <Pages {...data} fileName={fileName} startPage={page} />}
      </LoadState>
    </Modal>
  )
}
