// Finds the PDF page a card was made from, using the slide title and text.

const STOPWORDS = new Set(
  ('der die das den dem des ein eine einer einem einen und oder aber ist sind war wird werden ' +
    'von zu im in am an auf für mit bei aus nach als auch nicht wie dass sich es sie er ' +
    'the and for are was with that this from has have not can its into').split(' '),
)

const toWords = (text) =>
  (text ?? '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 2 && !STOPWORDS.has(word))

const coverage = (needles, haystack) =>
  needles.length ? needles.filter((word) => haystack.has(word)).length / needles.length : 0

/** Share of neighbouring word pairs that also appear next to each other. */
function pairCoverage(needles, pageWords) {
  if (needles.length < 2) return 0
  const pagePairs = new Set(pageWords.slice(1).map((word, i) => `${pageWords[i]} ${word}`))
  const pairs = needles.slice(1).map((word, i) => `${needles[i]} ${word}`)
  return coverage(pairs, pagePairs)
}

/** pages: [{ pageNumber, text }]. Returns 1 if nothing matches. */
export function findPage({ title, content }, pages) {
  const titleWords = toWords(title)
  const contentWords = toWords(content)
  let best = { pageNumber: 1, score: 0 }

  for (const page of pages) {
    const pageWords = toWords(page.text)
    const unique = new Set(pageWords)
    const score =
      0.4 * coverage(titleWords, unique) +
      0.4 * coverage(contentWords, unique) +
      0.2 * pairCoverage([...titleWords, ...contentWords], pageWords)
    if (score > best.score) best = { pageNumber: page.pageNumber, score }
  }
  return best.pageNumber
}

/** Sets sourcePage from the slide text and drops the helper fields. */
export function assignPages(cards, pagesByFile = {}) {
  return cards.map(({ slideTitle, slideContent, ...card }) => {
    const pages = pagesByFile[card.sourceFile]
    if (!pages || !(slideTitle || slideContent)) return card
    return { ...card, sourcePage: findPage({ title: slideTitle, content: slideContent }, pages) }
  })
}
