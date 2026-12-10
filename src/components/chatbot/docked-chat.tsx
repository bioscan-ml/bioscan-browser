import { Button } from '@/components/ui/button'
import { ChatMessage } from '@/hooks/chatbot/useSendMessage'
import { useChat } from '@/lib/chatbot/useChat'
import { PATHS } from '@/lib/constants'
import { cn } from '@/lib/cn'
import {
  ChevronDownIcon,
  ChevronUpIcon,
  Loader2Icon,
  MessagesSquareIcon,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChatActions, ChatRecordDialog } from './chat-actions'
import { ChatArtifacts } from './chat-artifacts'
import { ChatInput, useAttachmentDrop } from './chat-input'
import { MessageLink } from './chat-panel'

// Site-wide chat bar docked to the bottom of the page, so a question reads as
// querying the page. The latest answer opens in a full-width sheet above the
// bar: charts and specimen images get the room, while earlier turns live on
// the /chatbot page (same conversation via ChatContextProvider).
export const DockedChat = () => {
  const { pathname } = useLocation()
  const {
    messages,
    input,
    setInput,
    attachments,
    addAttachments,
    removeAttachment,
    submit,
    isPending,
  } = useChat()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [openProcessId, setOpenProcessId] = useState<string | null>(null)
  const seenCount = useRef(messages.length)
  const dropHandlers = useAttachmentDrop({
    isPending,
    attachmentCount: attachments.length,
    onAddAttachments: addAttachments,
  })

  const lastIndex = messages.length - 1
  const latest = messages[lastIndex]
  // Answers restored from a previous page load stay closed until asked for.
  useEffect(() => {
    if (messages.length > seenCount.current && latest?.role === 'assistant') {
      setSheetOpen(true)
    }
    seenCount.current = messages.length
  }, [messages.length, latest?.role])

  if (pathname === PATHS.CHATBOT) {
    return null
  }

  const answer = latest?.role === 'assistant' ? latest : undefined
  const question = answer
    ? messages
        .slice(0, lastIndex)
        .reverse()
        .find((message) => message.role === 'user')
    : undefined

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 flex flex-col"
      {...dropHandlers}
    >
      {sheetOpen && answer ? (
        <ResultsSheet
          answer={answer}
          onClose={() => setSheetOpen(false)}
          onOpenSpecimen={setOpenProcessId}
          question={question?.content}
        />
      ) : null}
      <div className="border-t bg-background shadow-[0_-4px_12px_rgba(0,0,0,0.08)]">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-1 px-4 py-3">
          {isPending ? (
            <div className="flex items-center gap-2 text-muted-foreground text-xs">
              <Loader2Icon className="h-3 w-3 animate-spin" />
              Thinking...
            </div>
          ) : null}
          <div className="flex items-end gap-2">
            <ChatInput
              attachments={attachments}
              className="min-w-0 flex-1"
              input={input}
              isPending={isPending}
              onAddAttachments={addAttachments}
              onInputChange={setInput}
              onRemoveAttachment={removeAttachment}
              onSubmit={submit}
              placeholder="Ask about this page or BIOSCAN-5M..."
            />
            {answer && !sheetOpen ? (
              <Button
                className="gap-1"
                onClick={() => setSheetOpen(true)}
                size="sm"
                title="Show the latest answer"
                variant="outline"
              >
                <ChevronUpIcon className="h-4 w-4" />
                Answer
              </Button>
            ) : null}
          </div>
        </div>
      </div>
      <ChatRecordDialog
        onClose={() => setOpenProcessId(null)}
        processid={openProcessId}
      />
    </div>
  )
}

const ResultsSheet = ({
  answer,
  question,
  onClose,
  onOpenSpecimen,
}: {
  answer: ChatMessage
  question?: string
  onClose: () => void
  onOpenSpecimen: (processid: string) => void
}) => {
  const hasActions = !!answer.actions?.length
  const hasArtifacts = !!(answer.charts?.length || answer.images?.length)

  return (
    <section
      aria-label="BioChat answer"
      className="border-t bg-muted shadow-[0_-8px_24px_rgba(0,0,0,0.12)]"
    >
      <div className="mx-auto w-full max-w-5xl">
        <div className="flex items-center justify-between gap-2 px-4 pt-3">
          <p className="text-muted-foreground min-w-0 truncate text-xs">
            {question ? `You asked: ${question}` : 'Latest answer'}
          </p>
          <div className="flex shrink-0 items-center gap-1">
            <Link
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 px-2 text-xs"
              to={PATHS.CHATBOT}
            >
              <MessagesSquareIcon className="h-3 w-3" />
              Full conversation
            </Link>
            <Button
              aria-label="Hide answer"
              className="h-7 w-7"
              onClick={onClose}
              size="icon"
              variant="ghost"
            >
              <ChevronDownIcon className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="max-h-[70vh] overflow-y-auto">
          <div
            className={cn(
              'space-y-3 px-4 pb-4 pt-2 text-sm',
              answer.error && 'text-destructive',
            )}
          >
            {hasArtifacts ? (
              <ChatArtifacts
                charts={answer.charts ?? []}
                images={answer.images ?? []}
                size="large"
              />
            ) : null}
            {answer.content ? (
              <p className="whitespace-pre-wrap break-words">
                {answer.content}
              </p>
            ) : null}
            {hasActions ? (
              <ChatActions
                actions={answer.actions ?? []}
                onOpenSpecimen={onOpenSpecimen}
              />
            ) : null}
            {!hasActions && answer.link ? (
              <MessageLink link={answer.link} />
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}
