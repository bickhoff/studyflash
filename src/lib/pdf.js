import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export async function openPdf(blob) {
  const data = await blob.arrayBuffer()
  return pdfjs.getDocument({ data }).promise
}

/** Text of every page, used to find the page a card belongs to. */
export async function extractPages(blob) {
  const document = await openPdf(blob)
  const pages = []
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber)
    const content = await page.getTextContent()
    pages.push({ pageNumber, text: content.items.map((item) => item.str).join(' ') })
  }
  await document.loadingTask.destroy()
  return pages
}
