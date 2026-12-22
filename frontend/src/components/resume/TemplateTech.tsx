import type { ResumeData } from '../../types'
import { PlaceholderText, contactParts, dateRange } from './PlaceholderText'

/** Tech / Fresh Grad template: puts Technical Skills & Projects prominently near the top. */
export function TemplateTech({
  data,
  highlightPlaceholders = true,
}: {
  data: ResumeData
  highlightPlaceholders?: boolean
}) {
  const contacts = contactParts(data.contact)

  return (
    <div className="font-sans text-slate-900 leading-[1.4] text-[9.8px] px-10 py-9">
      {/* Header */}
      <header className="flex flex-col gap-1 pb-3 mb-3.5 border-b-2 border-indigo-900">
        <div className="flex items-baseline justify-between gap-4 flex-wrap">
          <h1 className="text-[22px] font-bold tracking-tight text-indigo-950">
            {data.contact.full_name || 'Your Full Name'}
          </h1>
          {data.contact.headline && (
            <span className="font-mono text-[9px] text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
              {data.contact.headline}
            </span>
          )}
        </div>
        {contacts.length > 0 && (
          <p className="font-mono text-[8.2px] text-slate-600 mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5">
            {contacts.map((c, i) => (
              <span key={i}>{c}</span>
            ))}
          </p>
        )}
      </header>

      {/* Summary */}
      {data.summary.trim() && (
        <section className="mb-3 resume-block">
          <h2 className="font-mono text-[9px] font-semibold uppercase tracking-wider text-indigo-900 mb-1">
            // Summary
          </h2>
          <p className="text-[9.4px] text-slate-700">
            <PlaceholderText text={data.summary} highlight={highlightPlaceholders} />
          </p>
        </section>
      )}

      {/* Technical Skills (Prominent Top Placement) */}
      {data.skills.length > 0 && (
        <section className="mb-3.5 resume-block bg-slate-50 border border-slate-200 rounded-md p-2.5">
          <h2 className="font-mono text-[9px] font-semibold uppercase tracking-wider text-indigo-900 mb-1.5">
            // Technical Skills
          </h2>
          <div className="space-y-1 text-[9px]">
            {data.skills.map((cat) => (
              <div key={cat.id} className="grid grid-cols-[120px_1fr] gap-2">
                <span className="font-semibold text-slate-900 truncate">{cat.category || 'Core'}</span>
                <span className="font-mono text-[8.6px] text-slate-700">{cat.items.join(', ')}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Projects (Prominent Top Placement) */}
      {data.projects.length > 0 && (
        <section className="mb-3.5">
          <h2 className="font-mono text-[9px] font-semibold uppercase tracking-wider text-indigo-900 border-b border-indigo-200 pb-0.5 mb-2">
            // Key Projects
          </h2>
          <div className="space-y-2.5">
            {data.projects.map((proj) => (
              <div key={proj.id} className="resume-block">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="font-bold text-[10.1px] text-slate-900">{proj.name}</span>
                    {proj.tech_stack.length > 0 && (
                      <span className="font-mono text-[8.2px] text-indigo-700">
                        [{proj.tech_stack.join(', ')}]
                      </span>
                    )}
                  </div>
                  {proj.date && <span className="font-mono text-[8.2px] text-slate-500 shrink-0">{proj.date}</span>}
                </div>
                {proj.url && <div className="font-mono text-[8px] text-slate-500">{proj.url}</div>}
                {proj.bullets.length > 0 && (
                  <ul className="list-disc pl-4 space-y-0.5 mt-0.5 text-[9.3px] text-slate-700">
                    {proj.bullets.filter((b) => b.trim()).map((b, i) => (
                      <li key={i}>
                        <PlaceholderText text={b} highlight={highlightPlaceholders} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Experience */}
      {data.experience.length > 0 && (
        <section className="mb-3.5">
          <h2 className="font-mono text-[9px] font-semibold uppercase tracking-wider text-indigo-900 border-b border-indigo-200 pb-0.5 mb-2">
            // Experience
          </h2>
          <div className="space-y-2.5">
            {data.experience.map((exp) => (
              <div key={exp.id} className="resume-block">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="font-bold text-[10px] text-slate-900">{exp.role}</span>
                    {exp.company && <span className="text-indigo-800 font-medium"> @ {exp.company}</span>}
                  </div>
                  <span className="font-mono text-[8.2px] text-slate-500 shrink-0">
                    {dateRange(exp.start_date, exp.end_date, exp.is_current)}
                  </span>
                </div>
                {exp.location && <div className="text-[8.4px] text-slate-500">{exp.location}</div>}
                {exp.bullets.length > 0 && (
                  <ul className="list-disc pl-4 space-y-0.5 mt-0.5 text-[9.3px] text-slate-700">
                    {exp.bullets.filter((b) => b.trim()).map((b, i) => (
                      <li key={i}>
                        <PlaceholderText text={b} highlight={highlightPlaceholders} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Education */}
      {data.education.length > 0 && (
        <section className="mb-3 resume-block">
          <h2 className="font-mono text-[9px] font-semibold uppercase tracking-wider text-indigo-900 border-b border-indigo-200 pb-0.5 mb-1.5">
            // Education
          </h2>
          <div className="space-y-1.5">
            {data.education.map((edu) => (
              <div key={edu.id}>
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="font-bold text-[9.8px]">
                      {[edu.degree, edu.field_of_study].filter(Boolean).join(' in ') || edu.institution}
                    </span>
                    {edu.institution && (edu.degree || edu.field_of_study) && (
                      <span className="text-slate-600"> — {edu.institution}</span>
                    )}
                  </div>
                  <span className="font-mono text-[8.2px] text-slate-500 shrink-0">
                    {dateRange(edu.start_date, edu.end_date)}
                  </span>
                </div>
                {edu.gpa && <div className="font-mono text-[8.3px] text-indigo-700">GPA: {edu.gpa}</div>}
                {edu.highlights.length > 0 && (
                  <ul className="list-disc pl-4 text-[9px] text-slate-700 mt-0.5">
                    {edu.highlights.filter((h) => h.trim()).map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Certifications */}
      {data.certifications.length > 0 && (
        <section className="resume-block">
          <h2 className="font-mono text-[9px] font-semibold uppercase tracking-wider text-indigo-900 border-b border-indigo-200 pb-0.5 mb-1.5">
            // Certifications
          </h2>
          <ul className="list-disc pl-4 space-y-0.5 text-[9.1px] text-slate-700">
            {data.certifications.map((cert) => (
              <li key={cert.id}>
                {[cert.name, cert.issuer, cert.date].filter(Boolean).join(' — ')}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
