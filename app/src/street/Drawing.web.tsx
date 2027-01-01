import { memo } from 'react'

// A browser draws SVG text by itself. That is much faster than building it piece by piece, as phones have to.
export const Drawing = memo(({ xml, width, height }: { xml: string; width: number; height: number }) => (
  <div aria-hidden style={{ width, height }} dangerouslySetInnerHTML={{ __html: xml }} />
))
