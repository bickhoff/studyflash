/** Page texts of the generated demo PDFs: { fileName: [textOfPage1, …] } */
export async function extractTextFromSlides(files) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const result = {}
  for (const file of files) {
    const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
    const document = await task.promise
    result[file.name] = []
    for (let number = 1; number <= document.numPages; number += 1) {
      const content = await (await document.getPage(number)).getTextContent()
      result[file.name].push(content.items.map((item) => item.str).join(' '))
    }
    await task.destroy()
  }
  return result
}
