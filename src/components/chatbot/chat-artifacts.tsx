import { ChatChart, ChatImageArtifact } from '@/hooks/chatbot/useSendMessage'
import { cn } from '@/lib/cn'
import { useEffect, useRef, useState } from 'react'

type ArtifactSize = 'compact' | 'large'

// "compact" fits a narrow chat bubble; "large" is for the full-width results
// sheet, where visuals get the room instead of the conversation.
export const ChatArtifacts = ({
  charts,
  images,
  size = 'compact',
}: {
  charts: ChatChart[]
  images: ChatImageArtifact[]
  size?: ArtifactSize
}) => (
  <div className={cn('space-y-3', size === 'compact' && 'mt-3')}>
    {charts.map((spec, index) => (
      <figure className="overflow-hidden rounded-md border bg-background p-2" key={`chart-${index}`}>
        <VegaChart size={size} spec={spec} />
      </figure>
    ))}
    {images.length ? (
      <div
        className={cn(
          'grid gap-3',
          size === 'large'
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            : 'grid-cols-2 sm:grid-cols-3',
        )}
      >
        {images.map((image, index) => (
          <figure className="overflow-hidden rounded-md border bg-background" key={`${image.url}-${index}`}>
            <a href={image.url} rel="noreferrer" target="_blank">
              <img
                alt={image.caption || image.label || `BioChat result ${index + 1}`}
                className={cn(
                  'w-full object-contain',
                  size === 'large' ? 'max-h-[60vh] min-h-48' : 'aspect-[4/3]',
                )}
                loading="lazy"
                src={image.url}
              />
            </a>
            {image.caption || image.label ? (
              <figcaption className="px-2 py-1.5 text-xs">
                {image.label ? <span className="font-medium">{image.label}</span> : null}
                {image.label && image.caption ? ' · ' : ''}
                {image.caption}
              </figcaption>
            ) : null}
          </figure>
        ))}
      </div>
    ) : null}
  </div>
)

// Faceted and concatenated views can't size to a container in Vega-Lite.
const COMPOSITE_KEYS = ['facet', 'repeat', 'concat', 'hconcat', 'vconcat']

// Stretch single views to the container so a wide chart is not clipped by
// the panel it is shown in.
const fitToContainer = (spec: ChatChart, size: ArtifactSize): ChatChart => {
  if (COMPOSITE_KEYS.some((key) => key in spec)) return spec
  return {
    ...spec,
    width: 'container',
    ...(size === 'large' && typeof spec.height !== 'string'
      ? { height: Math.max(Number(spec.height) || 0, 360) }
      : {}),
    autosize: { type: 'fit', contains: 'padding' },
  }
}

const VegaChart = ({ spec, size }: { spec: ChatChart; size: ArtifactSize }) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let disposed = false
    let finalize: (() => void) | undefined
    setFailed(false)

    import('vega-embed')
      .then(({ default: embed }) => {
        if (disposed) return undefined
        return embed(
          container,
          fitToContainer(spec, size) as Parameters<typeof embed>[1],
          { actions: false, renderer: 'canvas' },
        )
      })
      .then((result) => {
        if (!result) return
        const { view } = result
        if (disposed) {
          view.finalize()
        } else {
          finalize = () => view.finalize()
        }
      })
      .catch(() => {
        if (!disposed) setFailed(true)
      })

    return () => {
      disposed = true
      finalize?.()
    }
  }, [spec, size])

  return (
    <div className="min-h-40 w-full min-w-0">
      {failed ? (
        <p className="text-muted-foreground p-3 text-xs">This chart could not be rendered.</p>
      ) : null}
      <div aria-label="BioChat chart" className="w-full" ref={containerRef} />
    </div>
  )
}