import { useEffect, useRef, useState } from "react";
import { toast, ToastContainer } from "react-toastify";
import {
  getPublicAgent,
  sendPublicMessage,
  transcribePublicAudio,
} from "../services/chat";
import type { PublicAgentConfig, PublicChatResponse } from "../services/chat";
import { playPublicSpeech } from "../services/voice";
import { useVoiceRecorder } from "../hooks/useVoiceRecorder";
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
  const [agentConfig, setAgentConfig] = useState<PublicAgentConfig | null>(
    null,
  );
  const [configLoading, setConfigLoading] = useState(true);
  const [mode, setMode] = useState<"chat" | "voice">("chat");
  const [speaking, setSpeaking] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const voiceRecorder = useVoiceRecorder({
    transcribe: (audioBlob) => transcribePublicAudio(publicId, audioBlob),
    onTranscriptionComplete: handleVoiceTranscription,
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);

  useEffect(() => {
    let active = true;

    async function loadAgent() {
      try {
        const config = await getPublicAgent(publicId);

        if (!active) return;

        setAgentConfig(config);
        setAgentName(config.name || "AI Assistant");

        if (config.voice_enabled && !config.chat_enabled) {
          setMode("voice");
        } else {
          setMode("chat");
        }
      } catch (error) {
        if (active) {
          toast.error(
            error instanceof Error
              ? error.message
              : "Unable to load this agent.",
          );
        }
      } finally {
        if (active) setConfigLoading(false);
      }
    }

    loadAgent();

    return () => {
      active = false;
    };
  }, [publicId]);

  async function handleVoiceTranscription(transcription: string) {
    const trimmedQuestion = transcription.trim();

    if (!trimmedQuestion) return;

    const userMessage: ChatMessage = {
      id: Date.now(),
      role: "user",
      content: trimmedQuestion,
    };

    setMessages((previous) => [...previous, userMessage]);
    setLoading(true);

    try {
      const response = await sendPublicMessage(publicId, trimmedQuestion);

      setAgentName(response.agent_name || "AI Assistant");

      const assistantMessage: ChatMessage = {
        id: Date.now() + 1,
        role: "assistant",
        content: response.answer,
        ticketAvailable: response.ticket_available,
        ticketUrl: response.ticket_url,
      };

      setMessages((previous) => [...previous, assistantMessage]);

      setSpeaking(true);

      try {
        await playPublicSpeech(publicId, response.answer);
      } catch (error) {
        console.error("Speech playback error:", error);
        toast.error("Could not play the voice response.");
      } finally {
        setSpeaking(false);
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to process your question.",
      );
    } finally {
      setLoading(false);
    }
  }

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

      {configLoading ? (
        <section className="public-chat-content">
          <p>Loading agent...</p>
        </section>
      ) : !agentConfig ||
        (!agentConfig.chat_enabled && !agentConfig.voice_enabled) ? (
        <section className="public-chat-content">
          <div className="chat-intro">
            <h1>Agent unavailable</h1>
            <p>This agent is currently unavailable.</p>
          </div>
        </section>
      ) : (
        <>
          {agentConfig.chat_enabled && agentConfig.voice_enabled && (
            <div className="public-mode-selector">
              <button
                type="button"
                className={mode === "chat" ? "active" : ""}
                onClick={() => {
                  voiceRecorder.reset();
                  setMode("chat");
                }}
              >
                Chat
              </button>

              <button
                type="button"
                className={mode === "voice" ? "active" : ""}
                onClick={() => setMode("voice")}
              >
                Voice
              </button>
            </div>
          )}

          {mode === "chat" && agentConfig.chat_enabled && (
            <section className="public-chat-content">
              <div className="chat-intro">
                <div className="chat-intro-icon">✦</div>
                <h1>How can I help you?</h1>
                <p>
                  Ask me anything. I'll use the knowledge provided by this
                  workspace to answer your questions.
                </p>
              </div>

              <div className="chat-messages">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`chat-message ${message.role}`}
                  >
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
                AI-generated responses may not always be accurate. Verify
                important information when necessary.
              </p>
            </section>
          )}

          {mode === "voice" && agentConfig.voice_enabled && (
            <section className="public-chat-content public-voice-content">
              <div className="chat-intro">
                <div className="chat-intro-icon">✦</div>
                <h1>Talk to {agentName}</h1>
                <p>Speak naturally. I'll listen and respond using voice.</p>
              </div>

              <div className="public-voice-panel">
                <div className="voice-status">
                  {voiceRecorder.status === "recording"
                    ? "Listening..."
                    : voiceRecorder.status === "transcribing"
                      ? "Understanding your speech..."
                      : loading
                        ? "Preparing your answer..."
                        : speaking
                          ? "Speaking..."
                          : voiceRecorder.status === "error"
                            ? "Something went wrong"
                            : "Ready when you are"}
                </div>

                <div className="voice-visualizer">
                  <div
                    className={`voice-orb ${
                      voiceRecorder.status === "recording" ? "recording" : ""
                    }`}
                    style={{
                      transform: `scale(${
                        1 + voiceRecorder.audioLevel * 0.35
                      })`,
                    }}
                  >
                    ✦
                  </div>
                </div>

                {voiceRecorder.transcript && (
                  <div className="voice-transcript">
                    <span>You said</span>
                    <p>{voiceRecorder.transcript}</p>
                  </div>
                )}

                {voiceRecorder.error && (
                  <p className="voice-error">{voiceRecorder.error}</p>
                )}

                <div className="voice-controls">
                  {voiceRecorder.status === "recording" ? (
                    <button type="button" onClick={voiceRecorder.stopRecording}>
                      Stop recording
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={voiceRecorder.startRecording}
                      disabled={
                        loading ||
                        speaking ||
                        voiceRecorder.status === "transcribing"
                      }
                    >
                      {voiceRecorder.status === "error" ||
                      voiceRecorder.status === "done"
                        ? "Try again"
                        : "Start speaking"}
                    </button>
                  )}
                </div>

                <p className="chat-disclaimer">
                  Recording stops automatically when you finish speaking.
                </p>
              </div>
            </section>
          )}
        </>
      )}

      <footer className="public-chat-footer">
        Powered by <strong>Voxora</strong>
      </footer>
    </main>
  );
}

export default PublicChat;
