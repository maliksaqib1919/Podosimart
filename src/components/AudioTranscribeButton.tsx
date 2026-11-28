import { useEffect, useRef, useState } from 'react';
import { AudioLines, Loader2, Square } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { transcribeAudioWithGemini } from '../utils/aiClient';

interface AudioTranscribeButtonProps {
  context: 'customer' | 'merchant';
  onTranscribed: (transcript: string, model: string) => void;
  onError: (message: string) => void;
  variant?: 'hero' | 'surface';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Failed to encode recorded audio'));
        return;
      }
      resolve(dataUrl.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio'));
    reader.readAsDataURL(blob);
  });
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

/**
 * Microphone recorder that sends recorded audio to `/api/ai/transcribe`
 * backed by `gemini-3.5-transcribe` on the server.
 */
export function AudioTranscribeButton({
  context,
  onTranscribed,
  onError,
  variant = 'hero',
}: AudioTranscribeButtonProps) {
  const { language } = useLanguage();
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const cleanupMedia = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupMedia();
    };
  }, []);

  const stopRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    setRecording(false);
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startRecording = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onError('Microphone capture is not supported in this browser.');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      onError('Audio recording (MediaRecorder) is unavailable in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = pickSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const audioBlob = new Blob(chunksRef.current, { type: finalMime });
        cleanupMedia();

        if (audioBlob.size < 400) {
          onError('Recording was too short. Please hold/speak for at least 1 second.');
          return;
        }

        setTranscribing(true);
        try {
          const base64 = await blobToBase64(audioBlob);
          const result = await transcribeAudioWithGemini(base64, finalMime, context, language);
          if (!result.transcript) {
            onError('Could not hear any speech clearly. Please try again.');
          } else {
            onTranscribed(result.transcript, result.model);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Transcription failed.';
          onError(msg);
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start();
      setSeconds(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setSeconds((prev) => {
          if (prev >= 24) {
            stopRecording();
            return prev;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      cleanupMedia();
      onError('Microphone permission denied. Please allow mic access to record & transcribe.');
    }
  };

  const handleClick = () => {
    if (transcribing) return;
    if (recording) {
      stopRecording();
    } else {
      void startRecording();
    }
  };

  const baseClasses =
    variant === 'hero'
      ? recording
        ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-400 ring-4 ring-rose-300/40'
        : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
      : recording
        ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-500 ring-2 ring-rose-200'
        : 'bg-teal-50 hover:bg-teal-100 text-[#0F766E] border-teal-200';

  return (
    <button
      type="button"
      disabled={transcribing}
      onClick={handleClick}
      title="Record microphone audio & transcribe via Gemini 3.5 Transcribe"
      className={`h-11 sm:h-12 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-70 ${baseClasses}`}
    >
      {transcribing ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>Transcribing...</span>
        </>
      ) : recording ? (
        <>
          <Square className="w-3.5 h-3.5 fill-current shrink-0" />
          <span className="font-mono tabular-nums">Stop ({seconds}s)</span>
        </>
      ) : (
        <>
          <AudioLines className="w-4 h-4 shrink-0" />
          <span>Transcribe AI</span>
        </>
      )}
    </button>
  );
}
