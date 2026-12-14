import { useEffect, useState } from 'react'
import { photos } from '../data/photos.js'

const UNSPLASH = 'https://unsplash.com/?utm_source=studyflash&utm_medium=referral'

const Credit = ({ href, children }) => (
  <a className="underline hover:text-white" href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
)

/** Shows the photo of a card, or the fallback while there is none. */
export default function CardPhoto({ query, fallback }) {
  const [photo, setPhoto] = useState(() => photos.peek(query))
  const [broken, setBroken] = useState(false)

  useEffect(() => {
    let active = true
    photos.find(query).then((found) => active && setPhoto(found))
    return () => {
      active = false
    }
  }, [query])

  // Broken: for example offline, when the browser has no copy of the image.
  if (!photo || broken) return fallback

  return (
    <figure className="mx-auto mb-4 w-full max-w-xs">
      <img
        src={photo.url}
        alt=""
        className="h-24 w-full rounded-xl object-cover sm:h-40"
        onError={() => setBroken(true)}
      />
      <figcaption className="mt-1 text-xs text-white/50">
        Foto: <Credit href={photo.authorUrl}>{photo.author}</Credit> /{' '}
        <Credit href={UNSPLASH}>Unsplash</Credit>
      </figcaption>
    </figure>
  )
}
