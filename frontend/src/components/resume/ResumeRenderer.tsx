import { contrast } from './design'
import type { CSSProperties } from 'react'
import { Phone, Mail, Globe, MapPin, Link, Code } from 'lucide-react'
import type { ResumeData, ResumeStyleConfig as Style } from '../../types'
import { sections, two, sizes, leading, photoSize, type Section } from './design'
import { PlaceholderText } from './PlaceholderText'
function Header({ data: d, s, image }: { data: ResumeData; s: Style; image: string }) {
  const c = d.contact
  const fields = [c.location, c.email, c.phone, c.linkedin, c.github, c.portfolio]
  const contact = (
    <div className="cv-contact">
      {fields.map((v, i) => {
        const Icon = [MapPin, Mail, Phone, Link, Code, Globe][i]
        return (
          v && (
            <span key={i}>
              {s.icons && <Icon size="1em" className="inline mr-1" />}
              {i >= 3 ? <a href={/^https?:\/\//i.test(v) ? v : 'https://' + v}>{v}</a> : v}
            </span>
          )
        )
      })}
    </div>
  )
  return (
    <header className={'cv-header ' + s.align + ' ' + s.position}>
      {s.position === 'top-left' && <Photo s={s} image={image} />}
      <div className="cv-identity">
        <div>
          <h1>{c.full_name}</h1>
          {c.headline}
        </div>
        {contact}
      </div>
      {!['top-left', 'sidebar-top'].includes(s.position) && <Photo s={s} image={image} />}
    </header>
  )
}
function Photo({ s, image }: { s: Style; image: string }) {
  const [width, height] = photoSize(s)
  return !s.photo ? null : image ? (
    <img alt="" src={image} style={{ width, height, flexShrink: 0 }} />
  ) : (
    <div
      className="no-print"
      style={{
        width,
        height,
        border: '1px dashed currentColor',
        borderRadius: s.shape === 'circle' ? '50%' : s.shape === 'rounded' ? 10 : 0,
        opacity: 0.45,
        flexShrink: 0,
        display: 'grid',
        placeItems: 'center',
      }}
    >
      +
    </div>
  )
}
function Block({ section, s, highlight }: { section: Section; s: Style; highlight: boolean }) {
  const txt = (v?: string) => <PlaceholderText text={v || ''} highlight={highlight} />
  return (
    <section>
      <h2 className={s.heading}>{section.name}</h2>
      <div>
        {section.entries.map((e, i) => (
          <article className="resume-block" key={i}>
            {(e.heading || e.date) && (
              <strong>
                {e.date && s.dates === 'right' && <small>{e.date}</small>}
                {txt(e.heading)}
                {s.dates === 'inline' && e.date && ' · ' + e.date}
              </strong>
            )}
            {e.items && (
              <>
                {' '}
                {s.skills === 'pills' ? (
                  e.items.map((a, j) => (
                    <span className="cv-pill" key={j}>
                      {a}
                    </span>
                  ))
                ) : s.skills === 'two-column-list' ? (
                  <div className="grid grid-cols-2 gap-x-2">
                    {e.items.map((a, j) => (
                      <span key={j}>{a}</span>
                    ))}
                  </div>
                ) : (
                  e.items.join(', ')
                )}
                {s.skills === 'proficiency-bars' && e.level != null && (
                  <div className="cv-meter">
                    <div style={{ width: e.level + '%', height: 4, background: 'currentColor' }} />
                  </div>
                )}
              </>
            )}
            {e.detail && <p>{txt(e.detail)}</p>}
            {!!e.bullets?.length && (
              <ul>
                {e.bullets.map((b, j) => (
                  <li key={j}>{txt(b)}</li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}
export function ResumeRenderer({
  data,
  s,
  bm,
  image,
  highlight,
}: {
  data: ResumeData
  s: Style
  bm: boolean
  image: string
  highlight: boolean
}) {
  const rows = sections(data, s, bm)
  const block = (r: Section) => <Block key={r.key} section={r} s={s} highlight={highlight} />
  const side = two(s) ? rows.filter((r) => s.side.includes(r.key)) : []
  const hasSide = side.length > 0 || (two(s) && s.photo && s.position === 'sidebar-top')
  const header = (
    <Header
      data={data}
      s={!two(s) && s.position === 'sidebar-top' ? { ...s, position: 'top-right' } : s}
      image={image}
    />
  )
  const banner = s.layout === 'top-banner'
  const fg = '#' + contrast(s.accent)
  return (
    <div
      className={'cv ' + s.layout}
      style={
        {
          '--ink': s.accent,
          '--contrast': fg,
          '--gap': s.gap + 'px',
          fontFamily: '"' + s.font + '", Arial, sans-serif',
          fontSize: sizes[s.size] + 'pt',
          lineHeight: leading[s.line],
        } as CSSProperties
      }
    >
      {banner && header}
      <div className={hasSide ? 'cv-columns' : ''}>
        {hasSide && (
          <aside
            className={s.surface === 'dark' ? 'cv-inverse' : s.surface}
            style={{ width: s.sidebarWidth + '%' }}
          >
            {s.position === 'sidebar-top' && <Photo s={s} image={image} />}
            {side.map(block)}
          </aside>
        )}
        <div className="cv-main">
          {!banner && header}
          {rows.filter((r) => !side.includes(r)).map(block)}
        </div>
      </div>
    </div>
  )
}
