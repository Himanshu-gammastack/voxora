import { useVoiceRecorder } from "../hooks/useVoiceRecorder";
import "./VoiceRecorder.css";
import { Mic } from "lucide-react";
import { sendPublicMessage } from "../services/chat";
import { useState } from "react";
import { toast } from "react-toastify";

interface VoiceAgent {
  id: string;
  public_id: string;
  name: string;
  description: string;
}

interface VoiceRecorderProps {
  agents: VoiceAgent[];
  selectedAgentId: string;
  onAgentChange: (id: string) => void;
}
export default function VoiceRecorder({
  agents,
  selectedAgentId,
  onAgentChange,
}: VoiceRecorderProps) {
  const {
    status,
    transcript,
    error,
    audioLevel,
    startRecording,
    stopRecording,
    reset,
  } = useVoiceRecorder();

  const [answer, setAnswer] = useState("");
  const [isAnswering, setIsAnswering] = useState(false);
  const handleAskAgent = async () => {
    if (!transcript || !selectedAgent?.public_id) return;

    try {
      setIsAnswering(true);
      setAnswer("");

      const response = await sendPublicMessage(
        selectedAgent.public_id,
        transcript,
      );

      setAnswer(response.answer);
    } catch (error) {
      console.error("Voice agent error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to get an answer from the agent.",
      );
    } finally {
      setIsAnswering(false);
    }
  };

  const isRecording = status === "recording";
  const isTranscribing = status === "transcribing";
  const selectedAgent = agents.find((agent) => agent.id === selectedAgentId);

  const statusText = {
    idle: "Click the microphone to start",
    recording: "Listening... Speak now",
    transcribing: "Transcribing your voice...",
    done: "Transcription complete",
    error: "Something went wrong",
  }[status];
  if (agents.length === 0) {
    return (
      <div className="voice-recorder">
        <div className="voice-recorder-header">
          <h2>No voice-enabled agents</h2>
          <p>
            You haven't created an agent with voice capabilities enabled. Enable
            voice for an existing agent or create a new one.
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="voice-recorder">
      <div className="voice-recorder-header">
        <span className="voice-recorder-eyebrow">VOXORA VOICE</span>
        <h2>Voice Assistant</h2>
        <p>Speak naturally. I'll listen and transcribe your question.</p>
        <div className="voice-agent-selector">
          <label htmlFor="voice-agent">Talking to</label>

          <select
            id="voice-agent"
            value={selectedAgentId}
            onChange={(e) => {
              onAgentChange(e.target.value);
              reset();
            }}
            disabled={status === "recording" || status === "transcribing"}
          >
            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.name}
              </option>
            ))}
          </select>

          {selectedAgent && <p>{selectedAgent.description}</p>}
        </div>
      </div>

      <div className="voice-recorder-center">
        <button
          className={`voice-mic-button ${isRecording ? "recording" : ""}`}
          onClick={isRecording ? stopRecording : startRecording}
          disabled={isTranscribing || !selectedAgent}
          aria-label={isRecording ? "Stop recording" : "Start recording"}
        >
          {isTranscribing ? (
            <span className="voice-spinner" />
          ) : (
            <Mic size={30} strokeWidth={1.8} />
          )}
        </button>

        <p className="voice-status">{statusText}</p>

        <div className={`voice-waveform ${isRecording ? "active" : ""}`}>
          {Array.from({ length: 25 }).map((_, index) => (
            <span
              key={index}
              style={{
                height: isRecording
                  ? `${Math.max(4, audioLevel * (15 + (index % 5) * 8))}px`
                  : "4px",
              }}
            />
          ))}
        </div>

        {isRecording && (
          <button className="voice-stop-button" onClick={stopRecording}>
            Stop recording
          </button>
        )}

        {isTranscribing && (
          <p className="voice-processing-text">
            Processing your audio. Please wait...
          </p>
        )}
      </div>

      {error && <div className="voice-error">{error}</div>}

      {transcript && (
        <div className="voice-transcript">
          <div className="voice-transcript-heading">
            <span>Your transcription</span>
            <span className="voice-transcript-check">✓</span>
          </div>

          <p>{transcript}</p>
        </div>
      )}
      {transcript && status === "done" && (
        <button
          className="voice-ask-button"
          onClick={handleAskAgent}
          disabled={isAnswering}
        >
          {isAnswering ? "Getting answer..." : "Ask Agent"}
        </button>
      )}

      {answer && (
        <div className="voice-answer">
          <span>AGENT RESPONSE</span>
          <p>{answer}</p>
        </div>
      )}

      {(status === "done" || status === "error") && (
        <button className="voice-retry-button" onClick={reset}>
          Try again
        </button>
      )}
    </div>
  );
}
