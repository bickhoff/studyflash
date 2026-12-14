// Prompts the user copies into an AI assistant together with their material.
import { ICON_NAMES } from './cardIcons.js'

const example = (sourceFields) => `{
  "flashcards": [
    {
      "front": "Frage oder Begriff",
      "back": "• Punkt 1\\n• Punkt 2",
      "sourceFile": "Name der PDF-Datei.pdf",
      ${sourceFields},
      "bulletPoints": true,
      "frontBulletPoints": false,
      "icon": "book",
      "imageQuery": "english words for a matching photo"
    }
  ]
}`

const RULES = `Richtlinien:
- Stelle präzise, lernfreundliche Fragen (Definitionen, Zusammenhänge, Anwendungen).
- Antworte knapp in Stichpunkten, damit sie schnell zu erfassen sind.
- Höchstens eine Karte pro Seite.
- Verwende für sourceFile den exakten Dateinamen der PDF.
- Setze "bulletPoints" auf true, wenn die Antwort aus Stichpunkten besteht.
- Formeln schreibst du in LaTeX zwischen $-Zeichen.
- Keine Zitiermarkierungen wie [cite: 1].
- Mögliche Werte für "icon": ${ICON_NAMES.join(', ')}
- "imageQuery" ist ein kurzer englischer Suchbegriff für ein passendes Foto.

Gib ausschließlich das JSON aus, ohne Erklärungen.`

export const PROMPTS = {
  classic: `Erstelle Lernkarten aus den beigefügten Unterlagen in diesem JSON-Format:

${example('"sourcePage": 5')}

- Gib für sourcePage die Seitenzahl an, von der die Karte stammt.

${RULES}`,

  smart: `Erstelle Lernkarten aus den beigefügten Unterlagen in diesem JSON-Format:

${example('"slideTitle": "Titel der Folie",\n      "slideContent": "Kompletter Text der Folie"')}

- slideTitle ist der exakte Folientitel, slideContent der vollständige Folientext.
  Damit findet die App die Seite selbst.

${RULES}`,
}
