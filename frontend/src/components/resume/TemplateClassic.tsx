import type { ResumeData } from '../../types'
import { PlaceholderText, contactParts, dateRange } from './PlaceholderText'

export function TemplateClassic({
  data,
  highlightPlaceholders = true,
}: {
  data: ResumeData
  highlightPlaceholders?: boolean
}) {
  const contacts = contactParts(data.contact)

  return (
    <div className="font-serif text-[#111827] leading-[1.42] text-[10.2px] px-11 py-10">
      {/* Header */}
      <header className="text-center pb-3 mb-3 border-b border-slate-800">
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
          {data.contact.full_name || 'Your Full Name'}
        </h1>
        {data.contact.headline && (
          <p className="text-[11px] text-slate-700 mt-0.5">{data.contact.headline}</p>
        )}
        {contacts.length > 0 && (
          <p className="text-[9.2px] text-slate-600 mt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
            {contacts.map((c, i) => (
              <span key={i}>
                {i > 0 && <span className="mr-2 text-slate-400">|</span>}
                {c}
              </span>
            ))}
          </p>
        )}
      </header>

      {/* Summary */}
      {data.summary.trim() && (
        <section className="mb-3.5 resume-block">
          <h2 className="text-[10.5px] font-bold uppercase tracking-widest border-b border-slate-700 pb-0.5 mb-1.5">
            Professional Summary
          </h2>
          <p className="text-[9.8px] text-slate-800">
            <PlaceholderText text={data.summary} highlight={highlightPlaceholders} />
          </p>
        </section>
      )}

      {/* Experience */}
      {data.experience.length > 0 && (
        <section className="mb-3.5">
          <h2 className="text-[10.5px] font-bold uppercase tracking-widest border-b border-slate-700 pb-0.5 mb-1.5">
            Experience
          </h2>
          <div className="space-y-2.5">
            {data.experience.map((exp) => (
              <div key={exp.id} className="resume-block">
                <div className="flex items-baseline justify-between gap-3">
                  <div className="font-bold text-[10.4px]">
                    {exp.role}
                    {exp.company && <span className="font-normal text-slate-700"> — {exp.company}</span>}
                  </div>
                  <div className="text-[9px] italic text-slate-600 shrink-0">
                    {dateRange(exp.start_date, exp.end_date, exp.is_current)}
                  </div>
                </div>
                {exp.location && <div className="text-[9px] italic text-slate-600 mb-0.5">{exp.location}</div>}
                {exp.bullets.length > 0 && (
                  <ul className="list-disc pl-4 space-y-0.5 mt-0.5 text-[9.6px] text-slate-800">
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
        <section className="mb-3.5">
          <h2 className="text-[10.5px] font-bold uppercase tracking-widest border-b border-slate-700 pb-0.5 mb-1.5">
            Projects
          </h2>
          <div className="space-y-2">
            {data.projects.map((proj) => (
              <div key={proj.id} className="resume-block">
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <span className="font-bold text-[10.2px]">{proj.name}</span>
                    {proj.role && <span className="text-[9.3px] text-slate-700"> ({proj.role})</span>}
                  </div>
                  {proj.date && <span className="text-[9px] italic text-slate-600 shrink-0">{proj.date}</span>}
                </div>
                {proj.tech_stack.length > 0 && (
                  <div className="text-[8.8px] italic text-slate-600">
                    Technologies: {proj.tech_stack.join(', ')}
                  </div>
                )}
                {proj.bullets.length > 0 && (
                  <ul className="list-disc pl-4 space-y-0.5 mt-0.5 text-[9.6px] text-slate-800">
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
        <section className="mb-3.5 resume-block">
          <h2 className="text-[10.5px] font-bold uppercase tracking-widest border-b border-slate-700 pb-0.5 mb-1.5">
            Skills
          </h2>
          <div className="space-y-0.5 text-[9.6px]">
            {data.skills.map((cat) => (
              <div key={cat.id}>
                {cat.category && <span className="font-bold">{cat.category}: </span>}
                <span className="text-slate-800">{cat.items.join(', ')}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Education */}
      {data.education.length > 0 && (
        <section className="mb-3.5 resume-block">
          <h2 className="text-[10.5px] font-bold uppercase tracking-widest border-b border-slate-700 pb-0.5 mb-1.5">
            Education
          </h2>
          <div className="space-y-1.5">
            {data.education.map((edu) => (
              <div key={edu.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <span className="font-bold text-[10.1px]">
                      {[edu.degree, edu.field_of_study].filter(Boolean).join(' in ') || edu.institution}
                    </span>
                    {edu.institution && (edu.degree || edu.field_of_study) && (
                      <span className="text-slate-700"> — {edu.institution}</span>
                    )}
                  </div>
                  <span className="text-[9px] italic text-slate-600 shrink-0">
                    {dateRange(edu.start_date, edu.end_date)}
                  </span>
                </div>
                {(edu.location || edu.gpa) && (
                  <div className="text-[9px] italic text-slate-600">
                    {[edu.location, edu.gpa ? `GPA: ${edu.gpa}` : ''].filter(Boolean).join(' | ')}
                  </div>
                )}
                {edu.highlights.length > 0 && (
                  <ul className="list-disc pl-4 text-[9.3px] text-slate-800 mt-0.5">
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
          <h2 className="text-[10.5px] font-bold uppercase tracking-widest border-b border-slate-700 pb-0.5 mb-1.5">
            Certifications
          </h2>
          <ul className="list-disc pl-4 space-y-0.5 text-[9.5px] text-slate-800">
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
