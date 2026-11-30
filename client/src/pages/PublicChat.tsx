import { useEffect, useRef, useState } from "react";
import { toast, ToastContainer } from "react-toastify";
import { sendPublicMessage } from "../services/chat";
import type { PublicChatResponse } from "../services/chat";
import "../styles/PublicChat.css";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  ticketAvailable?: boolean;
  ticketUrl?: string | null;
}

interface PublicChatProps {
  publicId: string;
}

function PublicChat({ publicId }: PublicChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [agentName, setAgentName] = useState("AI Assistant");
  const [loading, setLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();

    const trimmedQuestion = question.trim();

    if (!trimmedQuestion || loading) return;

    const userMessage: ChatMessage = {
      id: Date.now(),
      role: "user",
      content: trimmedQuestion,
    };

    setMessages((previous) => [...previous, userMessage]);
    setQuestion("");
    setLoading(true);

    try {
      const response: PublicChatResponse = await sendPublicMessage(
        publicId,
        trimmedQuestion,
      );

      setAgentName(response.agent_name || "AI Assistant");

      const assistantMessage: ChatMessage = {
        id: Date.now() + 1,
        role: "assistant",
        content: response.answer,
        ticketAvailable: response.ticket_available,
        ticketUrl: response.ticket_url,
      };

      setMessages((previous) => [...previous, assistantMessage]);
    } catch (error: any) {
      toast.error(error.message || "Something went wrong.");

      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: "assistant",
          content: "Sorry, I couldn't process your question. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="public-chat-page">
      <ToastContainer position="top-right" autoClose={3000} theme="dark" />

      <header className="public-chat-header">
        <div className="public-chat-brand">
          <img src="/logo.png" alt="Voxora" />
          <span>voxora</span>
        </div>

        <div className="public-agent-identity">
          <div className="agent-online-indicator" />
          <span>{agentName}</span>
        </div>
      </header>

      <section className="public-chat-content">
        <div className="chat-intro">
          <div className="chat-intro-icon">✦</div>
          <h1>How can I help you?</h1>
          <p>
            Ask me anything. I'll use the knowledge provided by this workspace
            to answer your questions.
          </p>
        </div>

        <div className="chat-messages">
          {messages.map((message) => (
            <div key={message.id} className={`chat-message ${message.role}`}>
              {message.role === "assistant" && (
                <div className="message-avatar">✦</div>
              )}

              <div className="message-content">
                <div className="message-bubble markdown-content">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {message.content}
                  </ReactMarkdown>
                </div>

                {message.ticketAvailable && message.ticketUrl && (
                  <a
                    className="ticket-link"
                    href={message.ticketUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Get further assistance →
                  </a>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="chat-message assistant">
              <div className="message-avatar">✦</div>
              <div className="typing-indicator">
                <span />
                <span />
                <span />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        <form className="chat-input-area" onSubmit={handleSendMessage}>
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask your question..."
            rows={1}
            maxLength={2000}
            disabled={loading}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />

          <button
            type="submit"
            disabled={!question.trim() || loading}
            aria-label="Send message"
          >
            ↑
          </button>
        </form>

        <p className="chat-disclaimer">
          AI-generated responses may not always be accurate. Verify important
          information when necessary.
        </p>
      </section>

      <footer className="public-chat-footer">
        Powered by <strong>Voxora</strong>
      </footer>
    </main>
  );
}

export default PublicChat;
