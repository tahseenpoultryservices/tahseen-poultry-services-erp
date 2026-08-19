import {
  Loader2,
  Mic,
  MicOff,
  Sparkles,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

import { useTPSAIVoice } from "@/hooks/use-tps-ai-voice";
import { askBolaBrain } from "@/lib/bola/brain";
import { executeBolaCommand } from "@/lib/bola/voice-parser";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult:
    | ((event: SpeechRecognitionEventLike) => void)
    | null;
  onerror:
    | ((event: SpeechRecognitionErrorEventLike) => void)
    | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionConstructorLike {
  new (): SpeechRecognitionLike;
}

type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructorLike;
  webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
};

const AUTO_SEND_DELAY_MS = 550;
const LISTENING_TIMEOUT_MS = 15_000;

function cleanReply(value: string): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

export default function GlobalTPSAIMic() {
  const [listening, setListening] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [supported, setSupported] = useState(true);
  const [transcript, setTranscript] = useState("");
  const [expanded, setExpanded] = useState(false);

  const recognitionRef =
    useRef<SpeechRecognitionLike | null>(null);
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const autoSendTimerRef = useRef<number | null>(null);
  const listenTimeoutRef = useRef<number | null>(null);
  const thinkingRef = useRef(false);

  const {
    settings,
    speakReply,
    stop: stopVoice,
  } = useTPSAIVoice();

  useEffect(() => {
    thinkingRef.current = thinking;
  }, [thinking]);

  const clearTimers = useCallback(() => {
    if (autoSendTimerRef.current !== null) {
      window.clearTimeout(autoSendTimerRef.current);
      autoSendTimerRef.current = null;
    }

    if (listenTimeoutRef.current !== null) {
      window.clearTimeout(listenTimeoutRef.current);
      listenTimeoutRef.current = null;
    }
  }, []);

  const speak = useCallback(
    async (message: string) => {
      const cleanMessage = cleanReply(message);

      if (!cleanMessage) return;

      toast.success(cleanMessage);

      try {
        await speakReply(cleanMessage, {
          interrupt: true,
        });
      } catch {
        // Voice failure must not block ERP command execution.
      }
    },
    [speakReply],
  );

  const runCommand = useCallback(
    async (value: string): Promise<void> => {
      const command = cleanReply(value);

      if (!command || thinkingRef.current) return;

      clearTimers();
      stopVoice();
      setListening(false);
      setThinking(true);
      thinkingRef.current = true;
      setTranscript(command);
      setExpanded(true);

      try {
        const commandExecution =
          await executeBolaCommand(command);

        if (
          commandExecution.parsed.type !== "UNKNOWN"
        ) {
          await speak(
            commandExecution.result.message ||
              (commandExecution.result.success
                ? "Ho gaya Boss."
                : "Boss, command complete nahi ho saka."),
          );
          return;
        }

        const erpResult = await askBolaBrain(command);

        if (erpResult.reply) {
          await speak(erpResult.reply);
          return;
        }

        await speak(
          "Boss, command samajh nahi aayi. Dobara thora saaf bolen.",
        );
      } catch (error) {
        await speak(
          error instanceof Error
            ? `Boss, command complete nahi ho saki. ${error.message}`
            : "Boss, command complete nahi ho saki.",
        );
      } finally {
        try {
          recognitionRef.current?.abort();
        } catch {}

        finalTranscriptRef.current = "";
        interimTranscriptRef.current = "";
        clearTimers();

        setThinking(false);
        thinkingRef.current = false;
        setTranscript("");

        window.setTimeout(() => {
          setExpanded(false);
        }, 300);
      }
    },
    [clearTimers, speak, stopVoice],
  );

  const runCommandRef = useRef(runCommand);

  useEffect(() => {
    runCommandRef.current = runCommand;
  }, [runCommand]);

  useEffect(() => {
    const speechWindow =
      window as SpeechRecognitionWindow;

    const RecognitionConstructor =
      speechWindow.SpeechRecognition ??
      speechWindow.webkitSpeechRecognition;

    if (!RecognitionConstructor) {
      setSupported(false);
      return;
    }

    const recognition =
      new RecognitionConstructor();

    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang =
      settings.language === "pa"
        ? "pa-PK"
        : "ur-PK";
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setListening(true);
      setExpanded(true);
      setTranscript("");
      finalTranscriptRef.current = "";
      interimTranscriptRef.current = "";

      listenTimeoutRef.current =
        window.setTimeout(() => {
          try {
            recognition.stop();
          } catch {
            // Already stopped.
          }
        }, LISTENING_TIMEOUT_MS);
    };

    recognition.onresult = (event) => {
      let finalText = finalTranscriptRef.current;
      let interimText = "";

      for (
        let index = event.resultIndex;
        index < event.results.length;
        index += 1
      ) {
        const result = event.results[index];
        const value =
          result[0]?.transcript?.trim() ?? "";

        if (!value) continue;

        if (result.isFinal) {
          finalText =
            `${finalText} ${value}`.trim();
        } else {
          interimText =
            `${interimText} ${value}`.trim();
        }
      }

      finalTranscriptRef.current = finalText;
      interimTranscriptRef.current = interimText;

      const combined = [
        finalText,
        interimText,
      ]
        .filter(Boolean)
        .join(" ")
        .trim();

      setTranscript(combined);

      if (autoSendTimerRef.current !== null) {
        window.clearTimeout(
          autoSendTimerRef.current,
        );
      }

      if (finalText) {
        autoSendTimerRef.current =
          window.setTimeout(() => {
            const completed =
              finalTranscriptRef.current.trim();

            if (!completed) return;

            try {
              recognition.stop();
            } catch {
              // Already stopped.
            }

            void runCommandRef.current(completed);
          }, AUTO_SEND_DELAY_MS);
      }
    };

    recognition.onerror = (event) => {
      clearTimers();
      setListening(false);

      if (
        event.error === "not-allowed" ||
        event.error === "service-not-allowed"
      ) {
        toast.error(
          "Chrome mein microphone permission Allow karein.",
        );
        return;
      }

      if (event.error === "audio-capture") {
        toast.error(
          "Chrome ko microphone nahi mil raha.",
        );
        return;
      }

      if (event.error === "no-speech") {
        toast.error(
          "Boss, awaaz clear nahi mili. Dobara bolen.",
        );
        return;
      }

      if (event.error === "network") {
        toast.error(
          "Chrome speech service network error. Internet check karein.",
        );
        return;
      }

      if (event.error !== "aborted") {
        toast.error(
          `Voice recognition error: ${event.error}`,
        );
      }
    };

    recognition.onend = () => {
      clearTimers();
      setListening(false);

      finalTranscriptRef.current = "";
      interimTranscriptRef.current = "";
      setTranscript("");

      if (!thinkingRef.current) {
        setExpanded(false);
      }
    };

    recognitionRef.current = recognition;

    return () => {
      clearTimers();

      try {
        recognition.abort();
      } catch {
        // Already stopped.
      }

      recognitionRef.current = null;
    };
  }, [clearTimers, settings.language]);

  useEffect(() => {
    return () => {
      stopVoice();
    };
  }, [stopVoice]);

  const toggleListening =
    useCallback(async (): Promise<void> => {
      if (!supported) {
        toast.error(
          "Voice commands ke liye Google Chrome use karein.",
        );
        return;
      }

      if (thinkingRef.current) {
        toast.info(
          "Boss, pehle current command complete hone dein.",
        );
        return;
      }

      const recognition = recognitionRef.current;

      if (!recognition) {
        toast.error("Microphone ready nahi hai.");
        return;
      }

      if (listening) {
        try {
          recognition.stop();
        } catch {
          // Already stopped.
        }
        return;
      }

      stopVoice();
      clearTimers();

      try {
        const stream =
          await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });

        stream
          .getTracks()
          .forEach((track) => track.stop());

        recognition.lang =
          settings.language === "pa"
            ? "pa-PK"
            : "ur-PK";
        recognition.continuous = false;
        recognition.interimResults = true;

        finalTranscriptRef.current = "";
        interimTranscriptRef.current = "";
        setTranscript("");
        setExpanded(true);

        window.setTimeout(() => {
          try {
            recognition.start();
          } catch {
            toast.error(
              "Microphone start nahi ho saka. Dobara click karein.",
            );
          }
        }, 150);
      } catch {
        toast.error(
          "Boss, Chrome microphone access nahi le saka. Site microphone Allow karein.",
        );
      }
    }, [
      clearTimers,
      listening,
      settings.language,
      stopVoice,
      supported,
    ]);

  const closePanel = () => {
    clearTimers();

    try {
      recognitionRef.current?.abort();
    } catch {
      // Already stopped.
    }

    stopVoice();
    setListening(false);
    setThinking(false);
    thinkingRef.current = false;
    setTranscript("");
    setExpanded(false);
  };

  return (
    <div className="fixed bottom-4 right-4 z-[120] flex items-end gap-2">
      {expanded ? (
        <div className="w-[min(22rem,calc(100vw-6rem))] rounded-2xl border border-border bg-card/95 p-3 shadow-2xl backdrop-blur">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[12px] font-black">
              <Sparkles className="h-4 w-4 text-primary" />
              TPS AI
            </div>

            <button
              type="button"
              onClick={closePanel}
              className="rounded-lg p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              title="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="min-h-10 rounded-xl bg-muted/50 px-3 py-2 text-[12px] font-semibold leading-5 text-foreground">
            {thinking
              ? "Command execute ho rahi hai..."
              : listening
                ? transcript || "Boss, bolen..."
                : transcript || "Mic dabayein aur command dein."}
          </div>
        </div>
      ) : null}

      <button
        type="button"
        id="tps-global-ai-mic-trigger"
        onClick={() => {
          void toggleListening();
        }}
        disabled={thinking}
        className={
          "hidden h-14 w-14 items-center justify-center rounded-full border-4 border-background shadow-2xl transition-transform hover:scale-105 disabled:cursor-wait " +
          (listening
            ? "bg-red-500 text-white"
            : "bg-primary text-primary-foreground")
        }
        title={
          listening
            ? "Stop listening"
            : "TPS AI voice command"
        }
      >
        {thinking ? (
          <Loader2 className="h-6 w-6 animate-spin" />
        ) : listening ? (
          <MicOff className="h-6 w-6" />
        ) : (
          <Mic className="h-6 w-6" />
        )}
      </button>
    </div>
  );
}


