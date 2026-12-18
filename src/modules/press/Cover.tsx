import { Link } from 'react-router-dom'
import type { WinterDB } from '../../core/database'
import type { IssueCard } from '../../core/issue-card'
import { PhotoThumb } from './images'
import { editionLabel, periodText } from './purposes'
import { issuePath, studioPath } from './repository'

/** An edition as it would lie on a table: masthead, picture if it has one, headline. */
export function Cover({ db, card, photo }: { db: WinterDB; card: IssueCard; photo?: string }) {
  const draft = card.state === 'Draft'
  return (
    <article className={'press-cover' + (draft ? ' press-cover-draft' : '')}>
      <p className="press-cover-name" aria-hidden="true">The Aman Times</p>
      <p className="press-cover-line"><span>{editionLabel(card)}</span><span>{card.number}</span></p>
      {photo && <PhotoThumb db={db} id={photo} />}
      <Link to={draft ? studioPath(card.id) : issuePath(card.id)}>{card.headline}</Link>
      {card.subtitle && <p className="press-cover-deck">{card.subtitle}</p>}
      <p className="press-cover-foot"><span>{periodText(card)}</span>{card.state !== 'Published' && <strong>{card.state}</strong>}{card.favorite && <span>Favourite</span>}</p>
    </article>
  )
}
