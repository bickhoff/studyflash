// Sample module for the demo and for `npm run setup`. Each slide becomes one
// card and one PDF page.
import { addDays, toDateKey } from '../lib/dates.js'
import { createId } from '../lib/id.js'
import { review } from '../lib/scheduler.js'
import { createSlidesPdf } from './slidesPdf.js'

const slide = (icon, title, question, points, back) => ({ icon, title, question, points, back })

const CHAPTERS = [
  {
    file: '1 - Wie das Web funktioniert.pdf',
    slides: [
      slide('globe', 'HTTP', 'Was ist HTTP?', [
        'Protokoll zwischen Client und Server',
        'Arbeitet nach dem Prinzip Anfrage und Antwort',
        'Ist zustandslos',
      ]),
      slide('search', 'DNS', 'Welche Aufgabe hat das DNS?', [
        'Übersetzt Domainnamen in IP-Adressen',
        'Ist hierarchisch und verteilt aufgebaut',
        'Antworten werden zwischengespeichert',
      ]),
      slide('lock', 'HTTPS', 'Was leistet HTTPS zusätzlich zu HTTP?', [
        'Verschlüsselt die Verbindung mit TLS',
        'Prüft die Identität des Servers per Zertifikat',
        'Schützt Daten vor unbemerkter Veränderung',
      ]),
      slide('activity', 'Statuscodes', 'Wofür stehen die Klassen der HTTP-Statuscodes?', [
        '2xx: Anfrage erfolgreich',
        '3xx: Weiterleitung',
        '4xx: Fehler beim Client',
        '5xx: Fehler beim Server',
      ]),
      slide('key', 'Cookies', 'Wozu dienen Cookies?', [
        'Kleine Datenpakete, die der Browser speichert',
        'Werden bei passenden Anfragen mitgeschickt',
        'Halten zum Beispiel eine Anmeldung fest',
      ]),
      slide('database', 'Caching', 'Warum nutzt ein Browser einen Cache?', [
        'Bereits geladene Dateien wiederverwenden',
        'Weniger Datenverkehr und kürzere Ladezeiten',
        'Steuerbar über Header wie Cache-Control',
      ]),
      slide('rocket', 'CDN', 'Was ist ein Content Delivery Network?', [
        'Server an vielen Standorten weltweit',
        'Liefert Inhalte aus der Nähe der Nutzer aus',
        'Entlastet den Ursprungsserver',
      ]),
    ],
  },
  {
    file: '2 - HTML und CSS.pdf',
    slides: [
      slide('book-open', 'Semantisches HTML', 'Was bedeutet semantisches HTML?', [
        'Elemente beschreiben die Bedeutung des Inhalts',
        'Beispiele: nav, main, article, button',
        'Hilft Screenreadern und Suchmaschinen',
      ]),
      slide('settings', 'Box-Modell', 'Woraus besteht das CSS-Box-Modell?', [
        'Inhalt',
        'Innenabstand (padding)',
        'Rahmen (border)',
        'Außenabstand (margin)',
      ]),
      slide('map', 'Flexbox und Grid', 'Wann nimmt man Flexbox und wann Grid?', [
        'Flexbox: Anordnung in einer Richtung',
        'Grid: Zeilen und Spalten gleichzeitig',
        'Beides lässt sich kombinieren',
      ]),
      slide('target', 'Spezifität', 'Was entscheidet bei widersprüchlichen CSS-Regeln?', [
        'Zuerst Herkunft und !important',
        'Dann Spezifität: ID vor Klasse vor Element',
        'Bei Gleichstand gewinnt die spätere Regel',
      ]),
      slide('monitor', 'Responsive Design', 'Was gehört zu responsivem Design?', [
        'Viewport-Angabe im Kopf der Seite',
        'Flexible Größen statt fester Pixelbreiten',
        'Media Queries für Umbrüche',
      ]),
      slide('shield', 'Barrierefreiheit', 'Wie macht man eine Seite zugänglicher?', [
        'Alternativtexte für Bilder',
        'Ausreichender Farbkontrast',
        'Vollständig per Tastatur bedienbar',
      ]),
    ],
  },
  {
    file: '3 - JavaScript.pdf',
    slides: [
      slide('code', 'let und const', 'Worin unterscheiden sich let und const?', [
        'Beide gelten nur im umgebenden Block',
        'let darf neu zugewiesen werden',
        'const nicht, Objektinhalte bleiben änderbar',
      ]),
      slide('terminal', 'Gleichheit', 'Was ist der Unterschied zwischen == und ===?', [
        '== wandelt Typen vor dem Vergleich um',
        '=== vergleicht Wert und Typ',
        'Im Normalfall === verwenden',
      ]),
      slide('clock', 'Event Loop', 'Wie arbeitet der Event Loop?', [
        'JavaScript führt einen Befehl nach dem anderen aus',
        'Wartende Aufgaben liegen in Warteschlangen',
        'Promises werden vor Timern abgearbeitet',
      ]),
      slide('lightbulb', 'Closures', 'Was ist eine Closure?', [
        'Funktion samt Zugriff auf ihre Umgebung',
        'Variablen bleiben nach dem Aufruf erreichbar',
        'Nützlich für private Zustände',
      ]),
      slide('cpu', 'async und await', 'Was bewirkt await?', [
        'Wartet in einer async-Funktion auf ein Promise',
        'Blockiert dabei nicht den restlichen Code',
        'Fehler fängt man mit try und catch',
      ]),
      slide('shield', 'XSS', 'Wie verhindert man Cross-Site-Scripting?', [
        'Nutzereingaben nie als HTML einfügen',
        'textContent statt innerHTML verwenden',
        'Zusätzlich eine Content Security Policy setzen',
      ]),
      slide(
        'trending-up',
        'Binäre Suche',
        'Wie schnell ist die binäre Suche?',
        ['Setzt eine sortierte Liste voraus', 'Halbiert den Suchbereich je Schritt', 'Laufzeit O(log n)'],
        ['Setzt eine sortierte Liste voraus', 'Halbiert den Suchbereich je Schritt', 'Laufzeit $O(\\log n)$'],
      ),
    ],
  },
]

// Search term of the photo on each card, by slide title. All of them have a
// photo in the app (demoPhotos.js), so the demo needs no photo search.
const IMAGE_QUERIES = {
  HTTP: 'network cables',
  DNS: 'earth at night',
  HTTPS: 'padlock',
  Statuscodes: 'server room',
  Cookies: 'laptop on a desk',
  Caching: 'server room',
  CDN: 'earth at night',
  'Semantisches HTML': 'source code',
  'Box-Modell': 'web design sketch',
  'Flexbox und Grid': 'web design sketch',
  'Spezifität': 'web design sketch',
  'Responsive Design': 'laptop on a desk',
  Barrierefreiheit: 'laptop on a desk',
  'let und const': 'source code',
  Gleichheit: 'source code',
  'Event Loop': 'network cables',
  Closures: 'source code',
  'async und await': 'source code',
  XSS: 'padlock',
  'Binäre Suche': 'library books',
}

export const DEMO_MODULE = {
  name: 'Web-Grundlagen',
  description: 'Beispielmodul: HTTP, HTML, CSS und JavaScript',
}

/** Fresh cards and PDF files of the sample module. */
export function createDemoContent() {
  const cards = CHAPTERS.flatMap((chapter) =>
    chapter.slides.map((entry, index) => ({
      id: createId(),
      front: entry.question,
      back: (entry.back ?? entry.points).map((point) => `• ${point}`).join('\n'),
      sourceFile: chapter.file,
      sourcePage: index + 1,
      bulletPoints: true,
      frontBulletPoints: false,
      icon: entry.icon,
      imageQuery: IMAGE_QUERIES[entry.title],
    })),
  )
  const files = CHAPTERS.map((chapter) => {
    const bytes = createSlidesPdf(chapter.slides, chapter.file.replace(/\.pdf$/, ''))
    return new File([bytes], chapter.file, { type: 'application/pdf' })
  })
  return { cards, files }
}

// Invented learning history so that statistics and tags have something to show:
// [days ago, card numbers], rated in the order of RATINGS.
const HISTORY = [
  [4, [0, 1, 2, 3, 4]],
  [3, [5, 6, 7]],
  [2, [0, 1, 8, 9]],
  [1, [2, 3, 10, 11]],
]
const RATINGS = [3, 4, 2, 3, 4, 1, 3]

async function addHistory(store, moduleId, cards, now) {
  const states = new Map()
  let turn = 0
  for (const [daysAgo, numbers] of HISTORY) {
    const date = addDays(now, -daysAgo)
    for (const number of numbers) {
      const cardId = cards[number].id
      const rating = RATINGS[turn++ % RATINGS.length]
      const state = review(states.get(cardId), rating, date)
      states.set(cardId, state)
      const entry = { id: createId(), cardId, moduleId, rating, day: toDateKey(date) }
      await store.saveReview({ ...entry, reviewedAt: date.toISOString() }, state)
    }
  }
}

/** Fills an empty demo store with the sample module. */
export async function seedDemo(store, now = new Date()) {
  if ((await store.listModules()).length > 0) return
  const { cards, files } = createDemoContent()
  const moduleId = await store.saveModule(DEMO_MODULE, { cards, files })
  await addHistory(store, moduleId, cards, now)
}
