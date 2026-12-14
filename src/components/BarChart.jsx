import { useState } from 'react'

const roundUp = (value) => {
  const step = 10 ** Math.floor(Math.log10(value))
  return Math.ceil(value / step) * step
}

/**
 * One series of bars. data: [{ label, value }], value may be null.
 * The value of a bar shows on hover or focus; a hidden table repeats all values.
 */
export default function BarChart({ title, data, unit = '', max, empty = 'keine Daten' }) {
  const [active, setActive] = useState(null)
  const top = max ?? roundUp(Math.max(1, ...data.map((d) => d.value ?? 0)))
  const describe = (d) => `${d.label}: ${d.value === null ? empty : `${d.value}${unit}`}`

  return (
    <figure>
      <figcaption className="mb-1 font-semibold">{title}</figcaption>
      <p aria-hidden className="mb-2 h-5 text-sm text-white/70">
        {active === null ? `Maximum der Achse: ${top}${unit}` : describe(data[active])}
      </p>
      <div
        className="flex h-32 items-end gap-0.5 border-b border-t border-white/15"
        onPointerLeave={() => setActive(null)}
      >
        {data.map((d, index) => (
          <button
            key={d.label}
            type="button"
            aria-label={describe(d)}
            className="flex h-full flex-1 items-end justify-center rounded-t hover:bg-white/10"
            onPointerEnter={() => setActive(index)}
            onFocus={() => setActive(index)}
            onBlur={() => setActive(null)}
          >
            <span
              className="block w-full max-w-6 rounded-t bg-[#338ced]"
              style={{ height: `${((d.value ?? 0) / top) * 100}%` }}
            />
          </button>
        ))}
      </div>
      <div aria-hidden className="mt-1 flex justify-between text-xs text-white/60">
        <span>{data[0].label}</span>
        <span>{data.at(-1).label}</span>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.label}</th>
              <td>{d.value ?? empty}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
