import { buttonVariants } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  ChatAttachment,
  ChatLink,
  ChatMessage,
} from '@/hooks/chatbot/useSendMessage'
import { cn } from '@/lib/cn'
import { ChatArtifacts } from './chat-artifacts'
import { ChatInput, useAttachmentDrop } from './chat-input'
import { ExternalLinkIcon, Loader2Icon, PaperclipIcon } from 'lucide-react'
import { useState } from 'react'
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
  // Specimen opened from an action card; the dialog lives here so it works
  // on every page and keeps the chat open underneath.
  const [openProcessId, setOpenProcessId] = useState<string | null>(null)
  const dropHandlers = useAttachmentDrop({
    isPending,
    attachmentCount: attachments.length,
    onAddAttachments,
  })

  return (
    <div className="flex min-h-0 flex-1 flex-col" {...dropHandlers}>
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
      <ChatInput
        attachments={attachments}
        className="border-t p-3"
        input={input}
        isPending={isPending}
        onAddAttachments={onAddAttachments}
        onInputChange={onInputChange}
        onRemoveAttachment={onRemoveAttachment}
        onSubmit={onSubmit}
      />
      <ChatRecordDialog
        onClose={() => setOpenProcessId(null)}
        processid={openProcessId}
      />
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

// Fallback link for text-only answers; actions carry their own links.
export const MessageLink = ({ link }: { link: ChatLink }) =>
  link.status === 'available' ? (
    <Link
      className={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        'mt-2 h-7 gap-1.5 px-2 text-xs',
      )}
      to={link.url}
    >
      <ExternalLinkIcon className="h-3 w-3" />
      {link.label}
    </Link>
  ) : (
    <p className="text-muted-foreground mt-2 text-xs italic">
      {LINK_PLACEHOLDER_COPY[link.status]}
    </p>
  )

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
        {!hasActions && message.link ? (
          <MessageLink link={message.link} />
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
