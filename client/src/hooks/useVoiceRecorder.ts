import { useCallback, useRef, useState } from "react";
import { transcribeAudio } from "../services/voice";

type VoiceStatus = "idle" | "recording" | "transcribing" | "done" | "error";

const SILENCE_TIMEOUT = 1500;
const MIN_SPEECH_DURATION = 500;
const MAX_RECORDING_DURATION = 60000;
const NO_SPEECH_TIMEOUT = 10000;
const VOLUME_THRESHOLD = 0.025;

interface UseVoiceRecorderProps {
  onTranscriptionComplete: (text: string) => Promise<void>;
  transcribe?: (audioBlob: Blob) => Promise<string>;
}

export function useVoiceRecorder({
  onTranscriptionComplete,
  transcribe,
}: UseVoiceRecorderProps) {
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const [audioLevel, setAudioLevel] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animationRef = useRef<number | null>(null);

  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef(0);
  const firstSpeechTimeRef = useRef<number | null>(null);
  const lastSpeechTimeRef = useRef<number | null>(null);
  const stoppedRef = useRef(false);

  const cleanup = useCallback(() => {
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    if (audioContextRef.current) {
      void audioContextRef.current.close();
      audioContextRef.current = null;
    }

    setAudioLevel(0);
  }, []);

  const stopRecording = useCallback(() => {
    if (stoppedRef.current) return;

    stoppedRef.current = true;

    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }

    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
  }, []);

  const startRecording = useCallback(async () => {
    try {
      setError("");
      setTranscript("");
      setStatus("idle");

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      streamRef.current = stream;

      const mimeType = ["audio/webm;codecs=opus", "audio/webm"].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );

      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      );

      recorderRef.current = recorder;
      chunksRef.current = [];

      startTimeRef.current = performance.now();
      firstSpeechTimeRef.current = null;
      lastSpeechTimeRef.current = null;
      stoppedRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        cleanup();

        const audioBlob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });

        if (audioBlob.size === 0) {
          setError("No audio was recorded.");
          setStatus("error");
          return;
        }

        setStatus("transcribing");

        try {
          const transcription = transcribe
            ? await transcribe(audioBlob)
            : (await transcribeAudio(audioBlob)).transcription;

          setTranscript(transcription);
          setStatus("done");

          // Automatically send transcript to the selected agent
          await onTranscriptionComplete(transcription);
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "Transcription failed.",
          );
          setStatus("error");
        }
      };

      const audioContext = new AudioContext();
      audioContextRef.current = audioContext;

      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();

      analyser.fftSize = 2048;
      source.connect(analyser);

      const samples = new Float32Array(analyser.fftSize);

      recorder.start(250);
      setStatus("recording");

      const monitorAudio = () => {
        if (stoppedRef.current) return;

        analyser.getFloatTimeDomainData(samples);

        let sum = 0;

        for (const sample of samples) {
          sum += sample * sample;
        }

        const rms = Math.sqrt(sum / samples.length);
        const now = performance.now();

        setAudioLevel(Math.min(rms * 10, 1));

        if (rms > VOLUME_THRESHOLD) {
          if (firstSpeechTimeRef.current === null) {
            firstSpeechTimeRef.current = now;
          }

          lastSpeechTimeRef.current = now;
        }

        const elapsed = now - startTimeRef.current;

        // Maximum recording duration
        if (elapsed >= MAX_RECORDING_DURATION) {
          stopRecording();
          return;
        }

        // Stop if no speech is detected for 10 seconds
        if (
          firstSpeechTimeRef.current === null &&
          elapsed >= NO_SPEECH_TIMEOUT
        ) {
          setError("No speech detected. Please try again.");
          setStatus("error");
          stopRecording();
          return;
        }

        const speechDuration =
          firstSpeechTimeRef.current !== null &&
          lastSpeechTimeRef.current !== null
            ? lastSpeechTimeRef.current - firstSpeechTimeRef.current
            : 0;

        // Automatically stop after sufficient silence
        if (
          firstSpeechTimeRef.current !== null &&
          lastSpeechTimeRef.current !== null &&
          speechDuration >= MIN_SPEECH_DURATION &&
          now - lastSpeechTimeRef.current >= SILENCE_TIMEOUT
        ) {
          stopRecording();
          return;
        }

        animationRef.current = requestAnimationFrame(monitorAudio);
      };

      monitorAudio();
    } catch (err) {
      cleanup();

      setError(
        err instanceof Error ? err.message : "Unable to access microphone.",
      );

      setStatus("error");
    }
  }, [cleanup, stopRecording, onTranscriptionComplete, transcribe]);

  const reset = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      stoppedRef.current = true;
      recorderRef.current.stop();
    }

    cleanup();

    setStatus("idle");
    setTranscript("");
    setError("");
  }, [cleanup]);

  return {
    status,
    transcript,
    error,
    audioLevel,
    startRecording,
    stopRecording,
    reset,
  };
}
