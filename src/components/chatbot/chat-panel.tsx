import { Button, buttonVariants } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'
import { MAX_CHAT_ATTACHMENTS } from '@/hooks/chatbot/useChatMessages'
import { ChatAttachment, ChatMessage } from '@/hooks/chatbot/useSendMessage'
import { cn } from '@/lib/cn'
import { ChatArtifacts } from './chat-artifacts'
import {
  ExternalLinkIcon,
  Loader2Icon,
  PaperclipIcon,
  SendIcon,
  XIcon,
} from 'lucide-react'
import {
  ClipboardEvent,
  DragEvent,
  FormEvent,
  useEffect,
  useRef,
  useState,
} from 'react'
import { Link } from 'react-router-dom'
import { ChatActions, ChatRecordDialog } from './chat-actions'

type ChatPanelProps = {
  messages: ChatMessage[]
  input: string
  onInputChange: (value: string) => void
  onSubmit: () => void
  isPending: boolean
  attachments: File[]
  onAddAttachments: (files: File[]) => void
  onRemoveAttachment: (index: number) => void
  scrollAreaClassName?: string
}

// Message list + input form, shared by the dedicated /chatbot page and the
// floating chat widget. Images can be attached with the paperclip button,
// dropped anywhere on the panel, or pasted into the message box.
export const ChatPanel = ({
  messages,
  input,
  onInputChange,
  onSubmit,
  isPending,
  attachments,
  onAddAttachments,
  onRemoveAttachment,
  scrollAreaClassName,
}: ChatPanelProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  // Specimen opened from an action card; the dialog lives here so it works
  // on every page and keeps the chat open underneath.
  const [openProcessId, setOpenProcessId] = useState<string | null>(null)
  const canAttach = !isPending && attachments.length < MAX_CHAT_ATTACHMENTS
  // An attachment alone is enough: the backend asks its default question.
  const canSend = !isPending && (!!input.trim() || attachments.length > 0)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit()
  }

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    // Without this the browser navigates to the dropped file.
    if (canAttach && Array.from(e.dataTransfer.types).includes('Files')) {
      e.preventDefault()
    }
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    const files = Array.from(e.dataTransfer.files)
    if (!files.length) return
    e.preventDefault()
    if (canAttach) onAddAttachments(files)
  }

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.clipboardData.files)
    if (!files.length || !canAttach) return
    e.preventDefault()
    onAddAttachments(files)
  }

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <ScrollArea className={cn('flex-1 p-4', scrollAreaClassName)}>
        {messages.length === 0 ? (
          <p className="text-muted-foreground text-sm italic">
            Start the conversation below. You can also attach an insect photo.
          </p>
        ) : (
          <div className="space-y-4">
            {messages.map((message, index) => (
              <ChatBubble
                key={index}
                message={message}
                onOpenSpecimen={setOpenProcessId}
              />
            ))}
          </div>
        )}
        {isPending ? (
          <div className="flex items-center gap-2 text-muted-foreground text-sm mt-4">
            <Loader2Icon className="w-4 h-4 animate-spin" />
            Thinking...
          </div>
        ) : null}
      </ScrollArea>
      <form className="border-t p-3" onSubmit={handleSubmit}>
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
            className="min-h-10 resize-none"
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
                : 'Type a message...'
            }
            value={input}
          />
          <Button
            aria-label="Send"
            disabled={!canSend}
            size="icon"
            type="submit"
          >
            <SendIcon className="w-4 h-4" />
          </Button>
        </div>
      </form>
      <ChatRecordDialog
        onClose={() => setOpenProcessId(null)}
        processid={openProcessId}
      />
    </div>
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

// Copy shown in place of a link when the backend's `link.status` isn't
// "available" -- lets the user tell "this question just doesn't have
// browsable records" apart from "something went wrong".
const LINK_PLACEHOLDER_COPY: Record<string, string> = {
  no_filters: 'No specific filters found for this question.',
  not_applicable: 'No related records for this question.',
}

const ChatBubble = ({
  message,
  onOpenSpecimen,
}: {
  message: ChatMessage
  onOpenSpecimen: (processid: string) => void
}) => {
  const hasActions = !!message.actions?.length
  const hasArtifacts = !!(message.charts?.length || message.images?.length)

  return (
    <div
      className={cn(
        'flex',
        message.role === 'user' ? 'justify-end' : 'justify-start',
      )}
    >
      <div
        className={cn(
          'max-w-[80%] rounded-md px-4 py-2 text-sm',
          (hasActions || hasArtifacts) && 'w-full max-w-[95%]',
          message.error
            ? 'bg-destructive/10 text-destructive border border-destructive/30'
            : message.role === 'user'
              ? 'bg-primary text-primary-foreground'
              : 'bg-background border',
        )}
      >
        {message.attachments?.length ? (
          <MessageAttachments attachments={message.attachments} />
        ) : null}
        {message.content ? (
          <div className="whitespace-pre-wrap break-words">
            {message.content}
          </div>
        ) : null}
        {hasActions ? (
          <ChatActions
            actions={message.actions ?? []}
            onOpenSpecimen={onOpenSpecimen}
          />
        ) : null}
        {hasArtifacts ? (
          <ChatArtifacts charts={message.charts ?? []} images={message.images ?? []} />
        ) : null}
        {/* Actions carry their own links; `link` is the fallback for text-only answers. */}
        {!hasActions && message.link?.status === 'available' ? (
          <Link
            className={cn(
              buttonVariants({ variant: 'outline', size: 'sm' }),
              'mt-2 h-7 gap-1.5 px-2 text-xs',
            )}
            to={message.link.url}
          >
            <ExternalLinkIcon className="h-3 w-3" />
            {message.link.label}
          </Link>
        ) : null}
        {!hasActions && message.link && message.link.status !== 'available' ? (
          <p className="text-muted-foreground mt-2 text-xs italic">
            {LINK_PLACEHOLDER_COPY[message.link.status]}
          </p>
        ) : null}
      </div>
    </div>
  )
}

// Images the user sent with a message. After a reload only the names remain.
const MessageAttachments = ({
  attachments,
}: {
  attachments: ChatAttachment[]
}) => (
  <div className="mb-2 flex flex-wrap gap-2">
    {attachments.map((attachment, index) =>
      attachment.previewUrl ? (
        <img
          key={index}
          alt={attachment.name}
          className="h-24 max-w-full rounded-md border border-primary-foreground/30 object-cover"
          src={attachment.previewUrl}
          title={attachment.name}
        />
      ) : (
        <span
          key={index}
          className="inline-flex items-center gap-1 rounded border border-primary-foreground/30 px-1.5 py-0.5 text-xs"
        >
          <PaperclipIcon className="h-3 w-3" />
          {attachment.name}
        </span>
      ),
    )}
  </div>
)
