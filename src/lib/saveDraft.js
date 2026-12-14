import { assignPages } from './pageMatcher.js'
import { parseCards } from './importCards.js'

/** Page texts of the PDFs named by cards that still lack a page number. */
async function readPages(cards, findPdf) {
  const wanted = cards.filter((card) => card.slideTitle || card.slideContent)
  const names = [...new Set(wanted.map((card) => card.sourceFile).filter(Boolean))]
  if (names.length === 0) return {}

  const { extractPages } = await import('./pdf.js')
  const pages = {}
  for (const name of names) {
    const blob = await findPdf(name)
    if (blob) pages[name] = await extractPages(blob)
  }
  return pages
}

/** Saves what the module editor holds. */
export async function saveDraft(store, { id, isNew, name, description, text, existing, files, removedPdfIds }) {
  const cards = parseCards(text, { existing })
  const findPdf = async (fileName) =>
    files.find((file) => file.name === fileName) ?? (isNew ? null : store.getPdf(id, fileName))

  await store.saveModule(
    { id, name: name.trim(), description: description.trim() },
    { cards: assignPages(cards, await readPages(cards, findPdf)), files, removedPdfIds },
  )
}
