import { useChat } from '@/lib/chatbot/useChat'
import { PATHS } from '@/lib/constants'
import { Loader2Icon } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { ChatInput, useAttachmentDrop } from './chat-input'

// Site-wide bottom input; page-chat-results renders replies in the browser body.
export const DockedChat = () => {
  const { pathname } = useLocation()
  const {
    input,
    setInput,
    attachments,
    addAttachments,
    removeAttachment,
    submit,
    isPending,
  } = useChat()
  const dropHandlers = useAttachmentDrop({
    isPending,
    attachmentCount: attachments.length,
    onAddAttachments: addAttachments,
  })

  if (pathname === PATHS.CHATBOT) {
    return null
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 flex flex-col"
      {...dropHandlers}
    >
      <div className="border-t bg-background shadow-[0_-4px_12px_rgba(0,0,0,0.08)]">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-1 px-4 py-3">
          {isPending ? (
            <div className="flex items-center gap-2 text-muted-foreground text-xs">
              <Loader2Icon className="h-3 w-3 animate-spin" />
              Thinking...
            </div>
          ) : null}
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
        </div>
      </div>
    </div>
  )
}
