import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Play } from 'lucide-react'
import { PRICE_LADDER } from '../data/content.js'
import { posterUrl } from '../utils/videoEmbed.js'
import { PreviewPlayer, TAB_ICONS, warmUp } from './PriceLadder.jsx'

/* Under Pricing: every shown card with a preview video (admin: Programs → Edit → Preview video),
   grouped under its Pricing tab's name on the left; the picked card's video plays on the right.
   With no previews the section is left out. Nothing plays until a card or the play button is clicked. */
export default function TabPreviews() {
  const groups = PRICE_LADDER.map((g) => ({ ...g, items: g.items.filter((i) => !i.hidden && i.preview) })).filter((g) => g.items.length)
  const cards = groups.flatMap((g) => g.items.map((i) => ({ ...i, tab: g.id })))
  const [selected, setSelected] = useState(null)
  const [playing, setPlaying] = useState(false)
  // Whether the list has more above / below its visible part: drives the edge fades and the "More" button.
  const listRef = useRef(null)
  const [more, setMore] = useState({ up: false, down: false })
  const measure = () => {
    const el = listRef.current
    if (!el) return
    const up = el.scrollTop > 4
    const down = el.scrollTop + el.clientHeight < el.scrollHeight - 4
    setMore((m) => (m.up === up && m.down === down ? m : { up, down }))
  }
  useEffect(() => {
    measure()
    const ro = new ResizeObserver(measure) // the rail follows the video's height, which follows the page width
    if (listRef.current) ro.observe(listRef.current)
    return () => ro.disconnect()
  }, [cards.length])
  if (!cards.length) return null
  const card = cards.find((c) => c.key === selected) ?? cards[0]
  const poster = posterUrl(card.preview)
  const pick = (c) => { setSelected(c.key); setPlaying(true) }

  return (
    <section id="previews" className="section pl tp">
      <div className="section-head">
        <h2 className="h2">Watch before you enrol</h2>
        <p>Pick a program to see what you'll learn and how Copilot works in your everyday apps.</p>
      </div>

      <div className="tp__grid">
        {/* The rail takes the video window's height; the list scrolls inside it with no visible bar. */}
        <div className="tp__rail">
          <div className="tp__list" data-lenis-prevent ref={listRef} onScroll={measure} data-more-up={more.up || undefined} data-more-down={more.down || undefined}>
            {groups.map((g) => {
              const TabIcon = TAB_ICONS[g.id]
              return (
                <div key={g.id} className={`tp__group pl-panel--${g.id}`}>
                  <h3 className="tp__tab">{TabIcon && <TabIcon aria-hidden="true" />}{g.name}</h3>
                  <ul>
                    {g.items.map((c) => (
                      <li key={c.key ?? c.name}>
                        <button
                          type="button"
                          className="tp__item"
                          aria-pressed={c.key === card.key}
                          onClick={() => pick(c)}
                          onPointerEnter={() => warmUp(c.preview)}
                          onFocus={() => warmUp(c.preview)}
                        >
                          <span className="tp__icon" aria-hidden="true">
                            {c.logos ? c.logos.map((src) => <img key={src} src={src} alt="" width="22" height="22" loading="lazy" />) : TabIcon && <TabIcon />}
                          </span>
                          <span className="tp__text">
                            <strong>{c.name}</strong>
                            {c.includes && <small>{c.includes.split('\n')[0]}</small>}
                          </span>
                          <span className="tp__state" aria-hidden="true">
                            {playing && c.key === card.key ? <span className="tp__eq"><i /><i /><i /></span> : <Play />}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
          {more.down && (
            <button type="button" className="tp__more" onClick={() => listRef.current.scrollBy({ top: listRef.current.clientHeight * 0.7, behavior: 'smooth' })}>
              More programs <ChevronDown aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="tp__window">
          <div className="tp__bar" aria-hidden="true"><i /><i /><i /><span>{card.name}</span></div>
          {playing
            ? <PreviewPlayer key={card.key ?? card.name} name={card.name} link={card.preview} />
            : (
              <button
                type="button"
                className="tp__cover"
                style={poster ? { backgroundImage: `url(${poster})` } : undefined}
                onClick={() => setPlaying(true)}
                onPointerEnter={() => warmUp(card.preview)}
                aria-label={`Play the ${card.name} preview`}
              >
                <span className="tp__play" aria-hidden="true"><Play /></span>
              </button>
            )}
        </div>
      </div>
    </section>
  )
}
