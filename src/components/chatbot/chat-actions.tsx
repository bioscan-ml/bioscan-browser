import { DocDetailsDialog } from '@/components/doc-details/doc-details-dialog'
import { buttonVariants } from '@/components/ui/button'
import {
  ChatAction,
  ChatImageType,
  SimilarMatch,
  SpecimenCard,
  Taxonomy,
} from '@/hooks/chatbot/useSendMessage'
import { useRecord } from '@/hooks/useRecord'
import { cn } from '@/lib/cn'
import { ExternalLinkIcon, ImageOffIcon, SearchIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

const IMAGE_TYPE_LABELS: Record<ChatImageType, string> = {
  original_full: 'Original',
  original_256: 'Original',
  cropped: 'Cropped',
  cropped_256: 'Cropped',
}

// Most specific rank first, so a card is labelled by its species when known.
const LABEL_RANKS = [
  'species',
  'genus',
  'family',
  'order',
  'class',
  'phylum',
] as const
const LINEAGE_RANKS = ['order', 'family', 'genus', 'species'] as const

export const taxonLabel = (taxonomy: Taxonomy) =>
  LABEL_RANKS.map((rank) => taxonomy[rank]).find(Boolean) ?? 'Unknown taxon'

const lineage = (taxonomy: Taxonomy) =>
  LINEAGE_RANKS.map((rank) => taxonomy[rank])
    .filter(Boolean)
    .join(' › ')

// Thumbnails prefer the compact variant of whatever the action asked for.
const thumbnailSrc = (card: SpecimenCard, imageTypes: ChatImageType[]) => {
  if (!card.images) return undefined
  const wanted = imageTypes[0] ?? 'original_256'
  const compact: ChatImageType = wanted.startsWith('cropped')
    ? 'cropped_256'
    : 'original_256'
  return card.images[compact] ?? card.images[wanted]
}

const actionLinkClassName = cn(
  buttonVariants({ variant: 'outline', size: 'sm' }),
  'h-7 gap-1.5 px-2 text-xs',
)

type OpenSpecimen = (processid: string) => void

// Renders BioChat's structured actions under an assistant message.
export const ChatActions = ({
  actions,
  onOpenSpecimen,
}: {
  actions: ChatAction[]
  onOpenSpecimen: OpenSpecimen
}) => (
  <div className="mt-3 space-y-3">
    {actions.map((action, index) =>
      action.type === 'show_specimens' ? (
        <ShowSpecimens
          key={index}
          action={action}
          onOpenSpecimen={onOpenSpecimen}
        />
      ) : action.type === 'similar_specimens' ? (
        <SimilarSpecimens
          key={index}
          action={action}
          onOpenSpecimen={onOpenSpecimen}
        />
      ) : null,
    )}
  </div>
)

const ShowSpecimens = ({
  action,
  onOpenSpecimen,
}: {
  action: Extract<ChatAction, { type: 'show_specimens' }>
  onOpenSpecimen: OpenSpecimen
}) => {
  const single = action.specimens.length === 1 ? action.specimens[0] : null

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium">{action.title}</p>
      {single ? (
        <SpecimenImages
          card={single}
          imageTypes={action.image_types}
          onOpenSpecimen={onOpenSpecimen}
        />
      ) : (
        <SpecimenGrid
          cards={action.specimens}
          imageTypes={action.image_types}
          onOpenSpecimen={onOpenSpecimen}
        />
      )}
      <div className="flex flex-wrap gap-2">
        {single ? (
          <Link className={actionLinkClassName} to={single.record_path}>
            <ExternalLinkIcon className="h-3 w-3" />
            Open record
          </Link>
        ) : null}
        {action.search_path ? (
          <Link className={actionLinkClassName} to={action.search_path}>
            <SearchIcon className="h-3 w-3" />
            {typeof action.total === 'number'
              ? `View all ${action.total.toLocaleString()} specimens`
              : 'View in Search'}
          </Link>
        ) : null}
      </div>
    </div>
  )
}

const SimilarSpecimens = ({
  action,
  onOpenSpecimen,
}: {
  action: Extract<ChatAction, { type: 'similar_specimens' }>
  onOpenSpecimen: OpenSpecimen
}) => (
  <div className="space-y-2">
    <p className="text-xs font-medium">{action.title}</p>
    {action.prediction && lineage(action.prediction) ? (
      <p className="text-muted-foreground text-xs">
        Predicted: {lineage(action.prediction)}
      </p>
    ) : null}
    <SpecimenGrid
      cards={action.matches}
      imageTypes={action.image_types}
      onOpenSpecimen={onOpenSpecimen}
    />
    {action.explore_path ? (
      <Link className={actionLinkClassName} to={action.explore_path}>
        <SearchIcon className="h-3 w-3" />
        More like this
      </Link>
    ) : null}
  </div>
)

// Every requested image variant of one specimen (e.g. original and cropped).
const SpecimenImages = ({
  card,
  imageTypes,
  onOpenSpecimen,
}: {
  card: SpecimenCard
  imageTypes: ChatImageType[]
  onOpenSpecimen: OpenSpecimen
}) => {
  const types = imageTypes.length ? imageTypes : ['original_full' as const]

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-2">
        {types.map((type) => (
          <button
            key={type}
            className="rounded-md border border-input bg-card overflow-hidden text-left hover:bg-muted"
            onClick={() => onOpenSpecimen(card.processid)}
            title={`Open ${card.processid}`}
            type="button"
          >
            <SpecimenImage
              alt={`${card.processid} (${IMAGE_TYPE_LABELS[type].toLowerCase()})`}
              src={card.images?.[type]}
            />
            <div className="text-muted-foreground px-2 py-1 text-[11px]">
              {IMAGE_TYPE_LABELS[type]}
            </div>
          </button>
        ))}
      </div>
      <SpecimenCaption card={card} />
    </div>
  )
}

const SpecimenGrid = ({
  cards,
  imageTypes,
  onOpenSpecimen,
}: {
  cards: (SpecimenCard | SimilarMatch)[]
  imageTypes: ChatImageType[]
  onOpenSpecimen: OpenSpecimen
}) => (
  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
    {cards.map((card) => (
      <button
        key={`${card.processid}-${'rank' in card ? card.rank : ''}`}
        className="relative rounded-md border border-input bg-card overflow-hidden text-left hover:bg-muted"
        onClick={() => onOpenSpecimen(card.processid)}
        title={`Open ${card.processid}`}
        type="button"
      >
        <SpecimenImage
          alt={card.processid}
          src={thumbnailSrc(card, imageTypes)}
        />
        {'rank' in card ? (
          <span className="absolute left-1 top-1 rounded bg-background/90 px-1.5 py-0.5 text-[10px] font-medium">
            #{card.rank}
            {typeof card.distance === 'number'
              ? ` · ${card.distance.toFixed(3)}`
              : ''}
          </span>
        ) : null}
        <div className="space-y-0.5 p-2">
          <div className="truncate text-xs font-medium">
            {taxonLabel(card.taxonomy)}
          </div>
          <div className="text-muted-foreground truncate text-[11px]">
            {card.processid}
            {card.country ? ` · ${card.country}` : ''}
          </div>
        </div>
      </button>
    ))}
  </div>
)

const SpecimenImage = ({ alt, src }: { alt: string; src?: string }) =>
  src ? (
    <img
      alt={alt}
      className="aspect-[4/3] w-full object-cover"
      loading="lazy"
      src={src}
    />
  ) : (
    <div className="text-muted-foreground flex aspect-[4/3] w-full items-center justify-center bg-muted">
      <ImageOffIcon className="h-5 w-5" />
    </div>
  )

const SpecimenCaption = ({ card }: { card: SpecimenCard }) => {
  const place = [card.country, card.province_state].filter(Boolean).join(', ')

  return (
    <p className="text-muted-foreground text-xs">
      <span className="text-foreground font-medium">{card.processid}</span>
      {lineage(card.taxonomy) ? ` · ${lineage(card.taxonomy)}` : ''}
      {place ? ` · ${place}` : ''}
      {card.dna_bin ? ` · ${card.dna_bin}` : ''}
    </p>
  )
}

// Record detail dialog for a specimen clicked in the chat. Fetches the Solr
// record itself so it works on every page, not only Search/Find Similar.
export const ChatRecordDialog = ({
  processid,
  onClose,
}: {
  processid: string | null
  onClose: () => void
}) => {
  const { data } = useRecord({ id: processid, enabled: !!processid })

  return (
    <DocDetailsDialog
      doc={data}
      open={!!processid}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    />
  )
}
