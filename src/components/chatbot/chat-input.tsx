import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { MAX_CHAT_ATTACHMENTS } from '@/hooks/chatbot/useChatMessages'
import { cn } from '@/lib/cn'
import { PaperclipIcon, SendIcon, XIcon } from 'lucide-react'
import {
  ClipboardEvent,
  DragEvent,
  FormEvent,
  useEffect,
  useRef,
  useState,
} from 'react'

const canAttachMore = (isPending: boolean, attachmentCount: number) =>
  !isPending && attachmentCount < MAX_CHAT_ATTACHMENTS

// Drop handlers for a container that should accept image files.
export const useAttachmentDrop = ({
  isPending,
  attachmentCount,
  onAddAttachments,
}: {
  isPending: boolean
  attachmentCount: number
  onAddAttachments: (files: File[]) => void
}) => {
  const canAttach = canAttachMore(isPending, attachmentCount)

  return {
    onDragOver: (e: DragEvent<HTMLElement>) => {
      // Without this the browser navigates to the dropped file.
      if (canAttach && Array.from(e.dataTransfer.types).includes('Files')) {
        e.preventDefault()
      }
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      const files = Array.from(e.dataTransfer.files)
      if (!files.length) return
      e.preventDefault()
      if (canAttach) onAddAttachments(files)
    },
  }
}

type ChatInputProps = {
  input: string
  onInputChange: (value: string) => void
  onSubmit: () => void
  isPending: boolean
  attachments: File[]
  onAddAttachments: (files: File[]) => void
  onRemoveAttachment: (index: number) => void
  placeholder?: string
  className?: string
}

// Message box with image attachments (paperclip, paste), shared by the
// docked bar and the dedicated /chatbot page.
export const ChatInput = ({
  input,
  onInputChange,
  onSubmit,
  isPending,
  attachments,
  onAddAttachments,
  onRemoveAttachment,
  placeholder = 'Type a message...',
  className,
}: ChatInputProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const canAttach = canAttachMore(isPending, attachments.length)
  // An attachment alone is enough: the backend asks its default question.
  const canSend = !isPending && (!!input.trim() || attachments.length > 0)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit()
  }

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.clipboardData.files)
    if (!files.length || !canAttach) return
    e.preventDefault()
    onAddAttachments(files)
  }

  return (
    <form className={className} onSubmit={handleSubmit}>
      {attachments.length ? (
        <div className="mb-2 flex flex-wrap gap-2">
          {attachments.map((file, index) => (
            <PendingAttachment
              key={`${file.name}-${index}`}
              file={file}
              onRemove={() => onRemoveAttachment(index)}
            />
          ))}
        </div>
      ) : null}
      <div className="flex items-end gap-2">
        <input
          accept="image/*"
          className="hidden"
          multiple
          onChange={(e) => {
            onAddAttachments(Array.from(e.currentTarget.files ?? []))
            e.currentTarget.value = ''
          }}
          ref={fileInputRef}
          type="file"
        />
        <Button
          aria-label="Attach an insect image"
          disabled={!canAttach}
          onClick={() => fileInputRef.current?.click()}
          size="icon"
          title="Attach an insect image (or drop / paste one)"
          type="button"
          variant="outline"
        >
          <PaperclipIcon className="w-4 h-4" />
        </Button>
        <Textarea
          className={cn('min-h-10 resize-none')}
          onChange={(e) => onInputChange(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              onSubmit()
            }
          }}
          onPaste={handlePaste}
          placeholder={
            attachments.length
              ? 'Ask about the attached image, or just send it...'
              : placeholder
          }
          value={input}
        />
        <Button aria-label="Send" disabled={!canSend} size="icon" type="submit">
          <SendIcon className="w-4 h-4" />
        </Button>
      </div>
    </form>
  )
}

// Thumbnail of an image waiting to be sent. The object URL is created and
// revoked inside one effect so React's StrictMode double-mount (which runs
// cleanup once in development) cannot leave a revoked URL on screen.
const PendingAttachment = ({
  file,
  onRemove,
}: {
  file: File
  onRemove: () => void
}) => {
  const [previewUrl, setPreviewUrl] = useState<string>()

  useEffect(() => {
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  return (
    <div className="relative">
      {previewUrl ? (
        <img
          alt={file.name}
          className="h-14 w-14 rounded-md border object-cover"
          src={previewUrl}
          title={file.name}
        />
      ) : (
        <div className="h-14 w-14 rounded-md border bg-muted" />
      )}
      <button
        aria-label={`Remove ${file.name}`}
        className="absolute -right-1.5 -top-1.5 rounded-full border bg-background p-0.5 shadow"
        onClick={onRemove}
        type="button"
      >
        <XIcon className="h-3 w-3" />
      </button>
    </div>
  )
}
