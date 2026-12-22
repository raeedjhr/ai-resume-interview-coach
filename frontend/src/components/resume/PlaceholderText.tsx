import React from 'react'

/** Highlights editable [placeholder] tokens like [X%], [N users], [RM X] in preview text. */
export function PlaceholderText({
  text,
  highlight = true,
}: {
  text: string
  highlight?: boolean
}): React.ReactElement {
  if (!highlight || !text || !text.includes('[')) {
    return <>{text}</>
  }
  const parts = text.split(/(\[[^\]\n]{1,40}\])/g)
  return (
    <>
      {parts.map((part, idx) =>
        /^\[[^\]\n]{1,40}\]$/.test(part) ? (
          <span key={idx} className="placeholder-chip" title="Editable placeholder — replace with your real metric">
            {part}
          </span>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  )
}

export function dateRange(start: string, end: string, isCurrent?: boolean): string {
  const e = isCurrent ? 'Present' : end
  if (start && e) return `${start} – ${e}`
  return start || e || ''
}

export function contactParts(contact: {
  location: string
  email: string
  phone: string
  linkedin: string
  github: string
  portfolio: string
}): string[] {
  return [
    contact.location,
    contact.email,
    contact.phone,
    contact.linkedin,
    contact.github,
    contact.portfolio,
  ].filter((p) => p && p.trim().length > 0)
}
