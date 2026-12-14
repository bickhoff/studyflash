import { FileText } from 'lucide-react'
import { CARD_ICONS } from '../lib/cardIcons.js'
import { chapterOf, chapterTitle } from '../lib/deck.js'
import { TAGS } from '../lib/scheduler.js'
import { useSettings } from '../lib/settings.js'
import CardPhoto from './CardPhoto.jsx'
import RichText from './RichText.jsx'
import { Button, Panel } from './ui.jsx'

export default function Flashcard({ card, tag, revealed, flash, onShowPdf }) {
  const Icon = CARD_ICONS[card.icon]
  const { photos } = useSettings()
  const icon = Icon && <Icon aria-hidden className="mx-auto mb-4 h-8 w-8 text-blue-300" />

  return (
    <Panel as="article" className={`flex min-h-[22rem] flex-col p-5 sm:p-8 ${flash}`}>
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-white/10 px-3 py-1">{chapterTitle(chapterOf(card))}</span>
        <span
          className="rounded-full px-3 py-1 font-medium text-slate-900"
          style={{ backgroundColor: TAGS[tag].color }}
        >
          {TAGS[tag].label}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-center text-center">
        {photos && card.imageQuery ? (
          <CardPhoto query={card.imageQuery} fallback={icon} />
        ) : (
          icon
        )}
        <div className="text-xl font-semibold sm:text-2xl">
          <RichText text={card.front} />
        </div>
        {revealed && (
          <div className="mt-4 border-t border-white/20 pt-4 text-lg sm:mt-6 sm:pt-6">
            <RichText text={card.back} />
          </div>
        )}
      </div>

      {card.sourceFile && (
        <Button className="mt-4 self-center sm:mt-6" onClick={onShowPdf}>
          <FileText className="h-4 w-4" />
          Originalfolie ansehen{card.sourcePage ? ` · Seite ${card.sourcePage}` : ''}
        </Button>
      )}
    </Panel>
  )
}
