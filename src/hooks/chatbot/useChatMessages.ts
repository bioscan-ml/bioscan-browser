import { useEffect, useState } from 'react'
import { useActiveSpecimenIds } from './useActiveSpecimenIds'
import {
  ChatMessage,
  ChatRequestError,
  DEFAULT_IMAGE_PROMPT,
  useSendMessage,
} from './useSendMessage'

const STORAGE_KEY = 'chatbot-messages'

// Mirrors the backend's limit for images on one message.
export const MAX_CHAT_ATTACHMENTS = 5

// Files whose MIME type the OS left blank are still accepted by extension;
// the upload code labels them by it.
const IMAGE_FILE_RE = /\.(jpe?g|png|gif|webp|bmp|tiff?|heic|heif|avif)$/i

const isImageFile = (file: File) =>
  file.type.startsWith('image/') ||
  (!file.type && IMAGE_FILE_RE.test(file.name))

const isChatMessage = (value: unknown): value is ChatMessage => {
  const message = value as ChatMessage | null
  return (
    typeof message === 'object' &&
    message !== null &&
    (message.role === 'user' || message.role === 'assistant') &&
    typeof message.content === 'string' &&
    (message.actions === undefined || Array.isArray(message.actions)) &&
    (message.attachments === undefined || Array.isArray(message.attachments))
  )
}

// sessionStorage can throw (blocked site data, quota exceeded) and its
// contents can be anything, so both reads and writes fail soft: the chat
// keeps working in memory, it just won't survive a reload.
const getStoredMessages = (): ChatMessage[] => {
  try {
    const parsed: unknown = JSON.parse(
      sessionStorage.getItem(STORAGE_KEY) ?? '[]',
    )
    return Array.isArray(parsed) ? parsed.filter(isChatMessage) : []
  } catch {
    return []
  }
}

const storeMessages = (messages: ChatMessage[]) => {
  try {
    // Attachment previews are object URLs that die with this page, and the
    // image bytes themselves are never stored: only the file names survive.
    const storable = messages.map((message) =>
      message.attachments
        ? {
            ...message,
            attachments: message.attachments.map(({ name }) => ({ name })),
          }
        : message,
    )
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(storable))
  } catch {
    // Ignore: persistence is best-effort.
  }
}

const isTimeoutError = (error: unknown) =>
  error instanceof DOMException && error.name === 'TimeoutError'

// What the user reads when a request fails. The backend explains rejected
// input (image too large, unreadable, remote URL...), so that explanation is
// shown as is; server-side failures stay generic.
const errorMessage = (error: unknown) => {
  if (isTimeoutError(error)) {
    return 'BioChat took too long to respond, please try again.'
  }
  if (
    error instanceof ChatRequestError &&
    error.status < 500 &&
    error.serverMessage
  ) {
    return error.serverMessage
  }
  return 'Could not get a response, please try again.'
}

// Chat state (messages, input, pending attachments), persisted to
// sessionStorage so it survives reloads. Use it through ChatContextProvider /
// useChat rather than calling it directly, so the floating widget and the
// /chatbot page share one conversation. Must run inside the router: it reads
// the active specimen from the URL.
export const useChatMessages = () => {
  const [messages, setMessages] = useState<ChatMessage[]>(getStoredMessages)
  const [input, setInput] = useState('')
  const [attachments, setAttachments] = useState<File[]>([])
  const activeProcessIds = useActiveSpecimenIds()
  const { sendMessage, isPending } = useSendMessage()

  useEffect(() => {
    storeMessages(messages)
  }, [messages])

  const addAttachments = (files: File[]) => {
    setAttachments((prev) =>
      [...prev, ...files.filter(isImageFile)].slice(0, MAX_CHAT_ATTACHMENTS),
    )
  }

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index))
  }

  const submit = async () => {
    const trimmed = input.trim()

    if ((!trimmed && !attachments.length) || isPending) {
      return
    }

    // An image on its own asks the default question about it.
    const message = trimmed || DEFAULT_IMAGE_PROMPT
    const images = attachments
    setMessages((prev) => [
      ...prev,
      {
        role: 'user',
        content: message,
        attachments: images.length
          ? images.map((file) => ({
              name: file.name,
              previewUrl: URL.createObjectURL(file),
            }))
          : undefined,
      },
    ])
    setInput('')
    setAttachments([])

    try {
      const { reply, link, actions, charts, images: resultImages } = await sendMessage({
        message,
        images,
        activeProcessIds,
      })
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: reply,
          link,
          actions: actions.length ? actions : undefined,
          charts: charts.length ? charts : undefined,
          images: resultImages.length ? resultImages : undefined,
        },
      ])
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: errorMessage(error), error: true },
      ])
    }
  }

  return {
    messages,
    input,
    setInput,
    attachments,
    addAttachments,
    removeAttachment,
    submit,
    isPending,
  }
}
