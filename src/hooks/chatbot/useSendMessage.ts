import { BACKEND_BASE_PATH } from '@/lib/apiPaths'
import {
  CHAT_IMAGE_REQUEST_TIMEOUT,
  CHAT_REQUEST_TIMEOUT,
} from '@/lib/constants'
import { useMutation } from '@tanstack/react-query'

export type ChatImageType =
  | 'original_full'
  | 'original_256'
  | 'cropped'
  | 'cropped_256'

export type TaxonomyRank =
  | 'phylum'
  | 'class'
  | 'order'
  | 'family'
  | 'subfamily'
  | 'genus'
  | 'species'

export type Taxonomy = Partial<Record<TaxonomyRank, string>>

// One specimen inside a BioChat action. `images` is null when the record has
// no image location; `record_path` is a route in this app.
export type SpecimenCard = {
  processid: string
  taxonomy: Taxonomy
  country: string | null
  province_state: string | null
  dna_bin: string | null
  images: Record<ChatImageType, string> | null
  record_path: string
}

export type SimilarMatch = SpecimenCard & {
  rank: number
  distance: number | null
}

// Structured instructions BioChat returns next to its text answer. The shapes
// are defined in biochat/frontend_actions.py; the UI renders them as cards and
// in-app links instead of expecting the user to parse the text.
export type ChatAction =
  | {
      type: 'show_specimens'
      title: string
      image_types: ChatImageType[]
      specimens: SpecimenCard[]
      total: number | null
      search_path: string | null
    }
  | {
      type: 'similar_specimens'
      title: string
      query: { kind: 'image' | 'dna'; name: string | null }
      prediction: Taxonomy | null
      image_types: ChatImageType[]
      matches: SimilarMatch[]
      explore_path: string | null
    }

export type ChatChart = Record<string, unknown>

export type ChatImageArtifact = {
  url: string
  label?: string
  caption?: string
  process_id?: string
  variant?: string
}

// An image the user attached to a message. `previewUrl` is an object URL that
// only exists in this page; it is dropped when messages are persisted.
export type ChatAttachment = { name: string; previewUrl?: string }

export type ChatMessage = {
  role: 'user' | 'assistant'
  content: string
  error?: boolean
  link?: ChatLink
  actions?: ChatAction[]
  charts?: ChatChart[]
  images?: ChatImageArtifact[]
  attachments?: ChatAttachment[]
}

// Optional "view these records" link from BioChat, independent of the
// answer text. Only count/list/top/aggregate/distribution questions that
// resolved to concrete filters get a real, clickable link ("available");
// everything else carries a fixed status so the UI can show a placeholder
// instead of guessing from the answer text. `url` is a ready-to-use Search
// page path (already built server-side), so the frontend never needs to
// know the underlying filter keys.
export type ChatLink =
  | { status: 'available'; label: string; url: string }
  | { status: 'no_filters' | 'not_applicable' }

// Question sent when a message is nothing but an attachment. Mirrors
// DEFAULT_IMAGE_QUERY in biochat/pipeline.py.
export const DEFAULT_IMAGE_PROMPT =
  'Identify this insect and show the most similar BIOSCAN specimens.'

// The backend answered with an error status. `serverMessage` is its own
// explanation when it sent one (e.g. "Each image must be at most 15 MiB"), so
// the chat can show that instead of a generic failure.
export class ChatRequestError extends Error {
  status: number
  serverMessage?: string

  constructor(status: number, serverMessage?: string) {
    super(serverMessage ?? `Chat request failed with status ${status}`)
    this.name = 'ChatRequestError'
    this.status = status
    this.serverMessage = serverMessage
  }
}

type ChatCompletionResponse = {
  choices?: { message?: { content?: string } }[]
  link?: ChatLink
  actions?: ChatAction[]
  charts?: ChatChart[]
  images?: ChatImageArtifact[]
}

type ChatErrorResponse = { error?: string | { message?: string } }

export type SendMessageInput = {
  message: string
  // Attached images, sent as OpenAI `image_url` parts carrying data URLs.
  images?: File[]
  // Specimen record(s) the user is looking at, so "this specimen" resolves.
  activeProcessIds?: string[]
}

// Uploads travel as base64 inside JSON, so a multi-megabyte phone photo makes
// a slow request (and anything over 15 MiB is rejected). Larger images are
// re-encoded as a JPEG no bigger than this on the long edge first; the
// similarity model works on far smaller inputs anyway.
const MAX_UPLOAD_BYTES = 1024 * 1024
const MAX_UPLOAD_EDGE = 1600

const prepareImage = async (file: File): Promise<Blob> => {
  if (file.size <= MAX_UPLOAD_BYTES) return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(
      1,
      MAX_UPLOAD_EDGE / Math.max(bitmap.width, bitmap.height),
    )
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) return file
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9),
    )
    return blob && blob.size < file.size ? blob : file
  } catch {
    // Formats the browser cannot decode (e.g. HEIC) are sent as they are.
    return file
  }
}

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  heic: 'image/heic',
  heif: 'image/heif',
  avif: 'image/avif',
}

// The backend only accepts `data:image/...` URLs. A file the OS gave no MIME
// type reads back as application/octet-stream, so label it by its extension;
// the server sniffs the real format from the bytes anyway.
const readAsImageDataUrl = (blob: Blob, name: string) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const url = reader.result as string
      if (url.startsWith('data:image/')) {
        resolve(url)
        return
      }
      const extension = name.split('.').pop()?.toLowerCase() ?? ''
      const mime = MIME_BY_EXTENSION[extension] ?? 'image/jpeg'
      resolve(url.replace(/^data:[^;,]*/, `data:${mime}`))
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })

const readErrorMessage = async (res: Response) => {
  try {
    const data = (await res.json()) as ChatErrorResponse
    const message =
      typeof data.error === 'string' ? data.error : data.error?.message
    return typeof message === 'string' && message.trim()
      ? message.trim()
      : undefined
  } catch {
    return undefined
  }
}

export const useSendMessage = () => {
  const { mutateAsync, isPending } = useMutation({
    mutationFn: async ({
      message,
      images = [],
      activeProcessIds = [],
    }: SendMessageInput) => {
      const imageParts = await Promise.all(
        images.map(async (file) => ({
          type: 'image_url',
          image_url: {
            url: await readAsImageDataUrl(await prepareImage(file), file.name),
            name: file.name,
          },
        })),
      )
      const content = imageParts.length
        ? [{ type: 'text', text: message }, ...imageParts]
        : message

      const body: Record<string, unknown> = {
        model: 'biochat-hybrid-rag',
        messages: [{ role: 'user', content }],
      }
      if (activeProcessIds.length) {
        body.context = { active_process_ids: activeProcessIds }
      }

      const res = await fetch(`${BACKEND_BASE_PATH}/v2/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        // Without this a stalled backend leaves the chat stuck on
        // "Thinking..." forever. Rejects with a TimeoutError DOMException.
        signal: AbortSignal.timeout(
          images.length ? CHAT_IMAGE_REQUEST_TIMEOUT : CHAT_REQUEST_TIMEOUT,
        ),
      })

      if (!res.ok) {
        throw new ChatRequestError(res.status, await readErrorMessage(res))
      }

      const data = (await res.json()) as ChatCompletionResponse
      const reply = data.choices?.[0]?.message?.content
      const actions = Array.isArray(data.actions) ? data.actions : []
      const charts = Array.isArray(data.charts) ? data.charts : []
      const resultImages = Array.isArray(data.images) ? data.images : []

      if (!reply && !actions.length && !charts.length && !resultImages.length) {
        throw new ChatRequestError(res.status)
      }

      return {
        reply: reply ?? '',
        link: data.link,
        actions,
        charts,
        images: resultImages,
      }
    },
  })

  return { sendMessage: mutateAsync, isPending }
}
