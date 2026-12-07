import { ChatPanel } from '@/components/chatbot/chat-panel'
import { PageContent } from '@/components/page-content'
import { Badge } from '@/components/ui/badge'
import { useChat } from '@/lib/chatbot/useChat'

export const Chatbot = () => {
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

  return (
    <PageContent>
      <div className="py-6 space-y-6 md:py-12">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-accent">Chatbot</h1>
            <Badge variant="outline">Experimental</Badge>
          </div>
          <p className="text-muted-foreground">
            Ask questions about BIOSCAN-5M.
          </p>
        </div>
        <div className="flex h-[70vh] flex-col rounded-sm border bg-muted">
          <ChatPanel
            attachments={attachments}
            input={input}
            isPending={isPending}
            messages={messages}
            onAddAttachments={addAttachments}
            onInputChange={setInput}
            onRemoveAttachment={removeAttachment}
            onSubmit={submit}
          />
        </div>
      </div>
    </PageContent>
  )
}
