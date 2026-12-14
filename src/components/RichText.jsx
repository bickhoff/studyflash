// Card text: bullet lists, **bold** and formulas. Everything is rendered as
// text nodes; only KaTeX output (with its default "trust: false") is HTML.
import { Fragment } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { parseInline, parseRichText } from '../lib/richText.js'

function Formula({ tex, display }) {
  const html = katex.renderToString(tex, { throwOnError: false, displayMode: display })
  return <span dangerouslySetInnerHTML={{ __html: html }} />
}

function Inline({ text }) {
  return parseInline(text).map(({ type, value }, index) => {
    if (type === 'bold') return <strong key={index}>{value}</strong>
    if (type === 'math') return <Formula key={index} tex={value} />
    if (type === 'displayMath') return <Formula key={index} tex={value} display />
    return <Fragment key={index}>{value}</Fragment>
  })
}

export default function RichText({ text }) {
  const { intro, bullets } = parseRichText(text)

  return (
    <div className="space-y-3 break-words">
      {intro && (
        <p className="whitespace-pre-line">
          <Inline text={intro} />
        </p>
      )}
      {bullets.length > 0 && (
        <ul className="list-disc space-y-2 pl-6 text-left">
          {bullets.map((bullet, index) => (
            <li key={index}>
              <Inline text={bullet} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
