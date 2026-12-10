import { ChatMessage } from '@/hooks/chatbot/useSendMessage'
import { useChat } from '@/lib/chatbot/useChat'
import { PATHS } from '@/lib/constants'
import { cn } from '@/lib/cn'
import { MessagesSquareIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChatActions, ChatRecordDialog } from './chat-actions'
import { ChatArtifacts } from './chat-artifacts'
import { MessageLink } from './chat-panel'

// Display the newest answer as browser content, not inside the chat input UI.
export const PageChatResults = () => {
  const { pathname } = useLocation()
  const { messages } = useChat()
  const [openProcessId, setOpenProcessId] = useState<string | null>(null)
  const resultRef = useRef<HTMLElement>(null)
  const previousCount = useRef(messages.length)
  const answerIndex = messages.reduce(
    (latestIndex, message, index) =>
      message.role === 'assistant' ? index : latestIndex,
    -1,
  )
  const answer = answerIndex >= 0 ? messages[answerIndex] : undefined
  const question = answer
    ? messages
        .slice(0, answerIndex)
        .reverse()
        .find((message) => message.role === 'user')
    : undefined
  const latest = messages[messages.length - 1]

  useEffect(() => {
    if (messages.length > previousCount.current && latest?.role === 'assistant') {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    previousCount.current = messages.length
  }, [latest?.role, messages.length])

  if (pathname === PATHS.CHATBOT || !answer) {
    return null
  }

  return (
    <>
      <section
        aria-label="BioChat results"
        className="scroll-mt-20 border-b bg-background"
        ref={resultRef}
      >
        <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase text-muted-foreground">
                BioChat results
              </p>
              {question ? (
                <p className="mt-1 truncate text-sm font-medium">
                  {question.content}
                </p>
              ) : null}
            </div>
            <Link
              className="text-muted-foreground hover:text-foreground inline-flex shrink-0 items-center gap-1 px-2 text-xs"
              to={PATHS.CHATBOT}
            >
              <MessagesSquareIcon className="h-3.5 w-3.5" />
              Full conversation
            </Link>
          </div>
          <ResultContent
            answer={answer}
            onOpenSpecimen={setOpenProcessId}
          />
        </div>
      </section>
      <ChatRecordDialog
        onClose={() => setOpenProcessId(null)}
        processid={openProcessId}
      />
    </>
  )
}

const ResultContent = ({
  answer,
  onOpenSpecimen,
}: {
  answer: ChatMessage
  onOpenSpecimen: (processid: string) => void
}) => {
  const hasActions = !!answer.actions?.length
  const hasArtifacts = !!(answer.charts?.length || answer.images?.length)
  const hasVisuals = hasActions || hasArtifacts

  return (
    <div
      className={cn(
        'space-y-4',
        answer.error && 'text-destructive',
      )}
    >
      {hasVisuals ? (
        <div className="space-y-4">
          {hasArtifacts ? (
            <ChatArtifacts
              charts={answer.charts ?? []}
              images={answer.images ?? []}
              size="large"
            />
          ) : null}
          {hasActions ? (
            <ChatActions
              actions={answer.actions ?? []}
              onOpenSpecimen={onOpenSpecimen}
            />
          ) : null}
        </div>
      ) : null}
      {answer.content ? (
        <p className="max-w-5xl whitespace-pre-wrap break-words text-sm">
          {answer.content}
        </p>
      ) : null}
      {!hasActions && answer.link ? <MessageLink link={answer.link} /> : null}
    </div>
  )
}
