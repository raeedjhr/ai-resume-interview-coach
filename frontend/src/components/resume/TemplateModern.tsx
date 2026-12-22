import type { ResumeData } from '../../types'
import { PlaceholderText, contactParts, dateRange } from './PlaceholderText'

export function TemplateModern({
  data,
  highlightPlaceholders = true,
}: {
  data: ResumeData
  highlightPlaceholders?: boolean
}) {
  const contacts = contactParts(data.contact)

  return (
    <div className="font-sans text-slate-800 leading-[1.44] text-[10px] px-10 py-9">
      {/* Header */}
      <header className="pb-3.5 mb-4 border-b-2 border-teal-700">
        <h1 className="text-[24px] font-bold tracking-tight text-teal-800 leading-tight">
          {data.contact.full_name || 'Your Full Name'}
        </h1>
        {data.contact.headline && (
          <p className="text-[11.5px] font-medium text-slate-600 mt-0.5">{data.contact.headline}</p>
        )}
        {contacts.length > 0 && (
          <p className="text-[8.8px] text-slate-500 mt-2 flex flex-wrap gap-x-3 gap-y-0.5">
            {contacts.map((c, i) => (
              <span key={i}>{c}</span>
            ))}
          </p>
        )}
      </header>

      {/* Summary */}
      {data.summary.trim() && (
        <section className="mb-4 resume-block">
          <h2 className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-teal-700 mb-1.5">
            Professional Summary
          </h2>
          <p className="text-[9.6px] text-slate-700">
            <PlaceholderText text={data.summary} highlight={highlightPlaceholders} />
          </p>
        </section>
      )}

      {/* Experience */}
      {data.experience.length > 0 && (
        <section className="mb-4">
          <h2 className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-teal-700 border-b border-teal-100 pb-0.5 mb-2">
            Experience
          </h2>
          <div className="space-y-3">
            {data.experience.map((exp) => (
              <div key={exp.id} className="resume-block">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[10.4px] text-slate-900">{exp.role}</span>
                    {exp.company && (
                      <span className="text-teal-700 font-medium text-[9.8px]"> · {exp.company}</span>
                    )}
                  </div>
                  <span className="text-[8.7px] font-medium text-slate-500 shrink-0">
                    {dateRange(exp.start_date, exp.end_date, exp.is_current)}
                  </span>
                </div>
                {exp.location && <div className="text-[8.6px] text-slate-500 mb-1">{exp.location}</div>}
                {exp.bullets.length > 0 && (
                  <ul className="list-disc pl-4 space-y-0.5 text-[9.4px] text-slate-700">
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

      {/* Projects */}
      {data.projects.length > 0 && (
        <section className="mb-4">
          <h2 className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-teal-700 border-b border-teal-100 pb-0.5 mb-2">
            Selected Projects
          </h2>
          <div className="space-y-2.5">
            {data.projects.map((proj) => (
              <div key={proj.id} className="resume-block">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[10.1px] text-slate-900">{proj.name}</span>
                    {proj.role && <span className="text-[9px] text-slate-500"> — {proj.role}</span>}
                  </div>
                  {proj.date && <span className="text-[8.7px] text-slate-500 shrink-0">{proj.date}</span>}
                </div>
                {proj.tech_stack.length > 0 && (
                  <div className="text-[8.5px] text-teal-700 font-medium mt-0.5">
                    {proj.tech_stack.join('  •  ')}
                  </div>
                )}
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

      {/* Skills */}
      {data.skills.length > 0 && (
        <section className="mb-4 resume-block">
          <h2 className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-teal-700 border-b border-teal-100 pb-0.5 mb-2">
            Skills
          </h2>
          <div className="space-y-1.5 text-[9.2px]">
            {data.skills.map((cat) => (
              <div key={cat.id} className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                {cat.category && <span className="font-semibold text-slate-900 mr-1">{cat.category}:</span>}
                {cat.items.map((item, idx) => (
                  <span
                    key={idx}
                    className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-100 text-[8.5px]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Education */}
      {data.education.length > 0 && (
        <section className="mb-3.5 resume-block">
          <h2 className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-teal-700 border-b border-teal-100 pb-0.5 mb-2">
            Education
          </h2>
          <div className="space-y-2">
            {data.education.map((edu) => (
              <div key={edu.id}>
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[10px] text-slate-900">
                      {[edu.degree, edu.field_of_study].filter(Boolean).join(' in ') || edu.institution}
                    </span>
                    {edu.institution && (edu.degree || edu.field_of_study) && (
                      <span className="text-slate-600 text-[9.3px]"> · {edu.institution}</span>
                    )}
                  </div>
                  <span className="text-[8.6px] text-slate-500 shrink-0">
                    {dateRange(edu.start_date, edu.end_date)}
                  </span>
                </div>
                {(edu.location || edu.gpa) && (
                  <div className="text-[8.6px] text-slate-500">
                    {[edu.location, edu.gpa ? `GPA ${edu.gpa}` : ''].filter(Boolean).join(' · ')}
                  </div>
                )}
                {edu.highlights.length > 0 && (
                  <ul className="list-disc pl-4 text-[9.1px] text-slate-700 mt-0.5">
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
          <h2 className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-teal-700 border-b border-teal-100 pb-0.5 mb-1.5">
            Certifications
          </h2>
          <ul className="list-disc pl-4 space-y-0.5 text-[9.2px] text-slate-700">
            {data.certifications.map((cert) => (
              <li key={cert.id}>
                <span className="font-medium text-slate-900">{cert.name}</span>
                {cert.issuer && <span> · {cert.issuer}</span>}
                {cert.date && <span className="text-slate-500"> ({cert.date})</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
