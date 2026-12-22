import type { ResumeData } from '../../types'
import { styleFor } from './design'
import { ResumeRenderer } from './ResumeRenderer'

// Compatibility entry point for legacy template consumers.
export function TemplateClassic({
  data,
  highlightPlaceholders = true,
}: {
  data: ResumeData
  highlightPlaceholders?: boolean
}) {
  return (
    <ResumeRenderer
      data={data}
      s={styleFor(data, 'classic')}
      bm={false}
      image={data.photo_data_url || ''}
      highlight={highlightPlaceholders}
    />
  )
}
