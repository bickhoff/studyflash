// Parser for the light markup in card texts: bullet lists, **bold** and $math$.
// It returns plain data that React renders as text nodes, so card content can
// never inject HTML.

const INLINE = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\*\*[^*]+?\*\*)/g

export function parseInline(text) {
  return text
    .split(INLINE)
    .filter(Boolean)
    .map((part) => {
      if (part.length > 4 && part.startsWith('$$') && part.endsWith('$$')) {
        return { type: 'displayMath', value: part.slice(2, -2) }
      }
      if (part.length > 2 && part.startsWith('$') && part.endsWith('$')) {
        return { type: 'math', value: part.slice(1, -1) }
      }
      if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
        return { type: 'bold', value: part.slice(2, -2) }
      }
      return { type: 'text', value: part }
    })
}

const BULLET = /^\s*[•-]\s+/

export function parseRichText(text = '') {
  const intro = []
  const bullets = []

  for (const line of text.split('\n')) {
    if (BULLET.test(line)) bullets.push(line.replace(BULLET, '').trim())
    else if (bullets.length === 0) intro.push(line)
    else if (line.trim()) bullets[bullets.length - 1] += ` ${line.trim()}`
  }

  return { intro: intro.join('\n').trim(), bullets }
}
