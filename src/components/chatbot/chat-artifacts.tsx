import { ChatChart, ChatImageArtifact } from '@/hooks/chatbot/useSendMessage'
import { useEffect, useRef, useState } from 'react'

export const ChatArtifacts = ({
  charts,
  images,
}: {
  charts: ChatChart[]
  images: ChatImageArtifact[]
}) => (
  <div className="mt-3 space-y-3">
    {charts.map((spec, index) => (
      <figure className="overflow-hidden rounded-md border bg-background p-2" key={`chart-${index}`}>
        <VegaChart spec={spec} />
      </figure>
    ))}
    {images.length ? (
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {images.map((image, index) => (
          <figure className="overflow-hidden rounded-md border bg-background" key={`${image.url}-${index}`}>
            <a href={image.url} rel="noreferrer" target="_blank">
              <img
                alt={image.caption || image.label || `BioChat result ${index + 1}`}
                className="aspect-[4/3] w-full object-contain"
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

const VegaChart = ({ spec }: { spec: ChatChart }) => {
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
        return embed(container, spec as Parameters<typeof embed>[1], {
          actions: false,
          renderer: 'canvas',
        })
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
  }, [spec])

  return (
    <div className="min-h-40 min-w-0 overflow-x-auto">
      {failed ? (
        <p className="text-muted-foreground p-3 text-xs">This chart could not be rendered.</p>
      ) : null}
      <div aria-label="BioChat chart" ref={containerRef} />
    </div>
  )
}