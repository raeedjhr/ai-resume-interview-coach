import { useState } from 'react'
import type { ResumeData, ResumeStyleConfig as Style, PersonalField, LanguageCode } from '../../types'
import { order, title, colors, presets, preset, personal, two, compact, styleFor } from './design'
import { compress } from './photo'
type Props = { data: ResumeData; language: LanguageCode; change: (d: ResumeData) => void }
const toggle = <T,>(a: T[], k: T) => (a.includes(k) ? a.filter((v) => v !== k) : [...a, k])
const id = () => crypto.randomUUID()
export function Design({ data: d, language, change }: Props) {
  const bm = language === 'ms',
    t = (en: string, ms: string) => (bm ? ms : en),
    s = styleFor(d)
  const patch = (v: Partial<Style>) =>
    change({
      ...d,
      style_config: {
        ...s,
        ...v,
        ...(v.position === 'sidebar-top' && !two(s) ? { layout: 'sidebar-left' as const } : {}),
      },
    })
  const select = (key: keyof Style, label: string, values: string, ms?: string) => (
    <label>
      {label}
      <select
        value={String(s[key])}
        onChange={(e) => patch({ [key]: typeof s[key] === 'number' ? +e.target.value : e.target.value })}
      >
        {values.split('|').map((v, i) => (
          <option key={v} value={v}>
            {bm && ms ? ms.split('|')[i] : v.replaceAll('-', ' ')}
          </option>
        ))}
      </select>
    </label>
  )
  const check = (k: keyof Style, l: string) => (
    <label>
      <input type="checkbox" checked={!!s[k]} onChange={() => patch({ [k]: !s[k] })} />
      {l}
    </label>
  )
  const slider = (k: 'zoom' | 'x' | 'y' | 'gap', l: string, min = 0, max = 100, step = 1) => (
    <label>
      {l} · {s[k]}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={s[k]}
        onChange={(e) => patch({ [k]: +e.target.value })}
      />
    </label>
  )
  const keys = order(d, s)
  function move(i: number, n: number) {
    const next = [...keys]
    next.splice(i + n, 0, ...next.splice(i, 1))
    patch({ order: next })
  }
  const [error, setError] = useState('')
  async function upload(file?: File) {
    if (!file) return
    try {
      const photo_data_url = await compress(file)
      change({ ...d, photo_data_url, style_config: { ...s, photo: true } })
      setError('')
    } catch {
      setError(t('Choose JPG, PNG or WebP under 15 MB.', 'Pilih JPG, PNG atau WebP bawah 15 MB.'))
    }
  }
  return (
    <div className="cc-panel">
      <div className="cc-box space-y-3">
        <div className="cc-line justify-between">
          <strong>{t('Regional presets', 'Pratetap serantau')}</strong>
          <span className="text-teal-600">
            {s.paper} · {s.font}
          </span>
        </div>
        <select
          aria-label={t('Regional preset', 'Pratetap serantau')}
          value={s.preset}
          onChange={(e) => change({ ...d, style_config: preset(e.target.value) })}
        >
          {!presets[s.preset] && <option value={s.preset}>{s.preset}</option>}
          {Object.entries(presets).map(([k, v]) => (
            <option key={k} value={k}>
              {v[bm ? 1 : 0]}
            </option>
          ))}
        </select>
        <div className="cc-line">
          {colors.map((c, i) => (
            <button
              key={c}
              title={['Teal', 'Navy', 'Charcoal', 'Emerald', 'Burgundy', 'Slate', 'Royal Blue', 'Black'][i]}
              style={{ background: c, color: 'white', width: 29, height: 29, borderRadius: 30 }}
              onClick={() => patch({ accent: c })}
            >
              {s.accent === c ? '✓' : ''}
            </button>
          ))}
          <input
            aria-label={t('Custom accent', 'Warna pilihan')}
            type="color"
            value={s.accent}
            onChange={(e) => patch({ accent: e.target.value })}
          />
          <input
            key={s.accent}
            aria-label="HEX"
            style={{ width: 85 }}
            defaultValue={s.accent}
            onBlur={(e) => {
              if (/^#[0-9a-f]{6}$/i.test(e.target.value)) patch({ accent: e.target.value })
              else e.target.value = s.accent
            }}
          />
        </div>
        <button onClick={() => patch(compact)}>
          {t('Compact to Fit 1 Page', 'Padatkan untuk 1 halaman')}
        </button>
        <p className="opacity-75">
          {t(
            'Changing preset resets design and visibility. Your content stays saved in the editor.',
            'Pratetap menukar reka bentuk dan paparan. Kandungan kekal dalam penyunting.',
          )}
        </p>
      </div>
      <details open>
        <summary>{t('Layout & paper', 'Susun atur & kertas')}</summary>
        <div className="cc-grid">
          {select(
            'layout',
            t('Layout', 'Susun atur'),
            'single-column|sidebar-left|sidebar-right|top-banner|split-grid|formal-table',
            'Satu lajur|Sisi kiri|Sisi kanan|Sepanduk|Grid terbahagi|Jadual rasmi',
          )}
          {s.layout === 'top-banner' && select('bannerColumns', t('Columns', 'Lajur'), '1|2')}
          {two(s) && (
            <>
              {select('sidebarWidth', t('Sidebar %', 'Lebar sisi %'), '30|35')}
              {select('surface', t('Surface', 'Latar'), 'tinted|dark|white', 'Berwarna|Gelap|Putih')}
            </>
          )}
          {select('align', t('Header', 'Pengepala'), 'left|center|split', 'Kiri|Tengah|Terbahagi')}
          {select('paper', t('Paper', 'Kertas'), 'A4|Letter')}
          {select('margin', 'Margin', 'narrow|standard|wide', 'Sempit|Biasa|Lebar')}
          {slider('gap', t('Section gap', 'Jarak bahagian'), 2, 30)}
        </div>
      </details>
      <details open>
        <summary>{t('Profile photo', 'Foto profil')}</summary>
        <div className="cc-line">
          {check('photo', t('Show photo', 'Papar foto'))}
          {d.photo_data_url && (
            <button
              onClick={() => change({ ...d, photo_data_url: '', style_config: { ...s, photo: false } })}
            >
              {t('Remove photo', 'Buang foto')}
            </button>
          )}
        </div>
        <label
          className="cc-drop my-3"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            upload(e.dataTransfer.files[0])
          }}
        >
          {t('Drop photo or choose a file', 'Seret foto atau pilih fail')} · JPG / PNG / WebP
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              upload(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        {s.photo && (
          <div className="cc-grid">
            {select(
              'position',
              t('Placement', 'Kedudukan'),
              'top-left|top-right|top-center|sidebar-top',
              'Kiri atas|Kanan atas|Tengah atas|Atas sisi',
            )}
            {s.position === 'sidebar-top' && !two(s) && (
              <button onClick={() => patch({ layout: 'sidebar-left' })}>
                {t('Enable sidebar (currently top right)', 'Aktifkan sisi (kini kanan atas)')}
              </button>
            )}
            {select(
              'shape',
              t('Shape', 'Bentuk'),
              'circle|rounded|square|passport',
              'Bulat|Bucu bulat|Segi empat|Pasport',
            )}
            {select('photoSize', t('Photo size', 'Saiz foto'), 'sm|md|lg', 'Kecil|Sederhana|Besar')}
            {check('ring', t('Accent ring', 'Bingkai'))}
            {check('grayscale', t('Grayscale', 'Skala kelabu'))}
            {slider('zoom', 'Zoom', 1, 3, 0.05)}
            {slider('x', t('Horizontal', 'Mendatar'))}
            {slider('y', t('Vertical', 'Menegak'))}
          </div>
        )}
      </details>
      <details>
        <summary>{t('Typography & details', 'Tipografi & butiran')}</summary>
        <div className="cc-grid">
          {select(
            'font',
            t('Font', 'Fon'),
            'Inter|Plus Jakarta Sans|Merriweather|Georgia|Roboto|Source Serif 4|JetBrains Mono|Arial',
          )}
          {select('size', t('Text size', 'Saiz teks'), 'compact|normal|comfortable', 'Padat|Biasa|Selesa')}
          {select('line', t('Line height', 'Tinggi baris'), 'tight|normal|relaxed', 'Rapat|Biasa|Longgar')}
          {select(
            'heading',
            t('Headings', 'Tajuk'),
            'underline|left-bar|shaded-band|uppercase-minimal|boxed',
            'Garis bawah|Garis kiri|Jalur|Huruf besar|Kotak',
          )}
          {select(
            'skills',
            t('Skills', 'Kemahiran'),
            'categorized-inline|pills|two-column-list|proficiency-bars',
            'Kategori|Tag|Dua lajur|Bar tahap',
          )}
          {select('dates', t('Dates', 'Tarikh'), 'right|inline', 'Kanan|Sebaris')}
          {check('icons', t('Contact icons', 'Ikon hubungan'))}
        </div>
        {s.skills === 'proficiency-bars' &&
          d.skills.map((v, i) => (
            <label key={v.id}>
              {v.category} · {v.proficiency ?? '–'}%
              <input
                type="range"
                value={v.proficiency ?? 0}
                onChange={(e) =>
                  change({
                    ...d,
                    skills: d.skills.map((a, j) => (j === i ? { ...a, proficiency: +e.target.value } : a)),
                  })
                }
              />
            </label>
          ))}
      </details>
      <details open>
        <summary>{t('Section manager', 'Urus bahagian')}</summary>
        {keys.map((k, i) => (
          <div className="cc-line cc-row" key={k}>
            <input
              type="checkbox"
              aria-label={t('Show ', 'Papar ') + k}
              checked={!s.hidden.includes(k)}
              onChange={() => patch({ hidden: toggle(s.hidden, k) })}
            />
            <input
              aria-label={t('Title ', 'Tajuk ') + k}
              value={s.titles[k] || ''}
              placeholder={title(d, s, k, bm)}
              onChange={(e) => patch({ titles: { ...s.titles, [k]: e.target.value } })}
            />
            {two(s) && (
              <button onClick={() => patch({ side: toggle(s.side, k) })}>
                {s.side.includes(k) ? t('Sidebar', 'Sisi') : t('Main', 'Utama')}
              </button>
            )}
            <button aria-label={t('Up ', 'Naik ') + k} disabled={!i} onClick={() => move(i, -1)}>
              ↑
            </button>
            <button
              aria-label={t('Down ', 'Turun ') + k}
              disabled={i === keys.length - 1}
              onClick={() => move(i, 1)}
            >
              ↓
            </button>
          </div>
        ))}
      </details>
    </div>
  )
}

export function Extras({ data: d, language, change }: Props) {
  const bm = language === 'ms',
    t = (en: string, ms: string) => (bm ? ms : en),
    s = styleFor(d)
  const names: Record<string, string[]> = {
    language: ['Language', 'Bahasa'],
    proficiency: ['Level · MUET / CEFR', 'Tahap · MUET / CEFR'],
    title: ['Title', 'Tajuk / Jawatan'],
    issuer: ['Issuer', 'Penganjur'],
    date: ['Date', 'Tarikh'],
    description: ['Description', 'Keterangan'],
    name: ['Name', 'Nama'],
    company: ['Company', 'Syarikat'],
    email: ['Email', 'E-mel'],
    phone: ['Phone', 'Telefon'],
    heading: ['Heading', 'Tajuk'],
    subheading: ['Subheading', 'Subtajuk'],
    bullets: ['Bullets, one per line', 'Isi, satu setiap baris'],
  }
  function list<T extends Record<string, string | string[]>>(
    rows: T[],
    create: () => T,
    save: (a: T[]) => void,
  ) {
    return (
      <>
        {rows.map((row, i) => (
          <div className="cc-grid cc-row" key={String(row.id || i)}>
            {Object.keys(row)
              .filter((k) => names[k])
              .map((k) => {
                const v = row[k],
                  update = (value: string) =>
                    save(
                      rows.map((a, j) =>
                        i === j ? { ...a, [k]: Array.isArray(v) ? value.split('\n') : value } : a,
                      ),
                    )
                return (
                  <label key={k}>
                    {names[k][+bm]}
                    {Array.isArray(v) ? (
                      <textarea value={v.join('\n')} onChange={(e) => update(e.target.value)} />
                    ) : (
                      <input
                        value={v}
                        placeholder={k === 'proficiency' ? 'Native / MUET Band 4 / C1' : undefined}
                        onChange={(e) => update(e.target.value)}
                      />
                    )}
                  </label>
                )
              })}
            <button onClick={() => save(rows.filter((_, j) => j !== i))}>{t('Remove', 'Buang')}</button>
          </div>
        ))}
        <button className="my-2" onClick={() => save([...rows, create()])}>
          + {t('Add entry', 'Tambah rekod')}
        </button>
      </>
    )
  }
  const cs = d.custom_sections || []
  return (
    <div className="cc-panel mt-3">
      <details>
        <summary>{t('Personal details', 'Maklumat peribadi')}</summary>
        <p className="mb-3">
          {t(
            'Privacy · PDPA / EEO — Malaysian or GCC employers may ask about availability or work eligibility. For US / Canada and Singapore, omit photos and unrelated personal details. Share only what the vacancy requires. Unticked values stay in your saved record.',
            'Privasi · PDPA / EEO — Majikan Malaysia atau GCC mungkin bertanya tentang tarikh mula atau kelayakan bekerja. Untuk AS / Kanada dan Singapura, elakkan foto dan butiran peribadi yang tidak relevan. Kongsi yang diperlukan sahaja. Nilai tanpa tanda kekal disimpan.',
          )}
        </p>
        <div className="cc-grid">
          {(Object.keys(personal) as PersonalField[]).map((k) => (
            <div key={k}>
              <label>
                <input
                  type="checkbox"
                  checked={s.fields.includes(k) && !s.hidden.includes('personal_details')}
                  onChange={(e) =>
                    change({
                      ...d,
                      style_config: {
                        ...s,
                        fields: e.target.checked
                          ? [...new Set([...s.fields, k])]
                          : s.fields.filter((x) => x !== k),
                        hidden: s.hidden.filter((x) => x !== 'personal_details'),
                      },
                    })
                  }
                />
                {personal[k][+bm]}
              </label>
              <input
                aria-label={personal[k][+bm]}
                value={d.personal_details?.[k] || ''}
                onChange={(e) =>
                  change({ ...d, personal_details: { ...d.personal_details, [k]: e.target.value } })
                }
              />
            </div>
          ))}
        </div>
      </details>
      <details>
        <summary>{t('Languages', 'Bahasa')}</summary>
        {list(
          d.languages || [],
          () => ({ id: id(), language: '', proficiency: '' }),
          (languages) => change({ ...d, languages }),
        )}
      </details>
      <details>
        <summary>{t('Awards & Co-curricular', 'Anugerah & Kokurikulum')}</summary>
        {list(
          d.awards || [],
          () => ({ id: id(), title: '', issuer: '', date: '', description: '' }),
          (awards) => change({ ...d, awards }),
        )}
      </details>
      <details>
        <summary>{t('References', 'Rujukan')}</summary>
        <label>
          <input
            type="checkbox"
            checked={!!d.references_on_request}
            onChange={() => change({ ...d, references_on_request: !d.references_on_request })}
          />
          {t('References available upon request', 'Rujukan disediakan atas permintaan')}
        </label>
        {!d.references_on_request &&
          list(
            d.references || [],
            () => ({ id: id(), name: '', title: '', company: '', email: '', phone: '' }),
            (references) => change({ ...d, references }),
          )}
      </details>
      <details>
        <summary>{t('Custom sections', 'Bahagian tersuai')}</summary>
        {cs.map((c, i) => (
          <div key={c.id} className="cc-row">
            <input
              aria-label={t('Section title', 'Tajuk bahagian')}
              value={c.title}
              onChange={(e) =>
                change({
                  ...d,
                  custom_sections: cs.map((v, j) => (i === j ? { ...v, title: e.target.value } : v)),
                })
              }
            />
            {list(
              c.items,
              () => ({ heading: '', subheading: '', date: '', bullets: [] as string[] }),
              (items) => change({ ...d, custom_sections: cs.map((v, j) => (i === j ? { ...v, items } : v)) }),
            )}
            <button onClick={() => change({ ...d, custom_sections: cs.filter((_, j) => i !== j) })}>
              {t('Remove section', 'Buang bahagian')}
            </button>
          </div>
        ))}
        <button
          onClick={() =>
            change({
              ...d,
              custom_sections: [...cs, { id: id(), title: t('Interests', 'Minat'), items: [] }],
            })
          }
        >
          + {t('Add section', 'Tambah bahagian')}
        </button>
      </details>
    </div>
  )
}
