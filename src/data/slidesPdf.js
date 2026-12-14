// Writes a small slide deck as PDF, so the demo ships no binary files.

// Characters outside Latin-1 that the PDF encoding (WinAnsi) supports.
const WIN_ANSI = { '•': 0x95, '–': 0x96, '„': 0x84, '“': 0x93, '”': 0x94, '’': 0x92, '€': 0x80, '…': 0x85 }

const encode = (text) =>
  Array.from(text, (char) => {
    const code = WIN_ANSI[char] ?? char.charCodeAt(0)
    return String.fromCharCode(code <= 0xff ? code : 0x3f)
  })
    .join('')
    .replace(/[\\()]/g, '\\$&')

const line = (font, size, x, y, color, text) =>
  `BT /${font} ${size} Tf ${color} rg ${x} ${y} Td (${encode(text)}) Tj ET`

function drawSlide({ title, points }, footer) {
  return [
    '0.11 0.16 0.29 rg 0 384 842 90 re f',
    line('F2', 30, 48, 418, '1 1 1', title),
    ...points.map((point, i) => line('F1', 20, 48, 320 - i * 44, '0.12 0.12 0.16', `• ${point}`)),
    line('F1', 12, 48, 30, '0.45 0.45 0.5', footer),
  ].join('\n')
}

/** slides: [{ title, points }]. Returns the PDF as bytes. */
export function createSlidesPdf(slides, deckTitle) {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    null, // page tree, filled in below
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ]

  const pageIds = slides.map((slide, index) => {
    const content = drawSlide(slide, `${deckTitle} – Seite ${index + 1}`)
    const contentId = objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
    return objects.push(
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 474] ' +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`,
    )
  })
  const kids = pageIds.map((id) => `${id} 0 R`).join(' ')
  objects[1] = `<< /Type /Pages /Kids [${kids}] /Count ${pageIds.length} >>`

  let pdf = '%PDF-1.4\n'
  const offsets = objects.map((body, index) => {
    const offset = pdf.length
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`
    return offset
  })
  const xrefOffset = pdf.length
  const entries = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${entries}`
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`

  return Uint8Array.from(pdf, (char) => char.charCodeAt(0))
}
