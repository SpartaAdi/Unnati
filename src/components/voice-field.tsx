"use client";

import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { Mic, MicOff } from "lucide-react";

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechConstructor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function useVoiceDictation(onTranscript: (spoken: string) => void) {
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const callbackRef = useRef(onTranscript);

  useEffect(() => {
    callbackRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    return () => {
      recRef.current?.stop();
    };
  }, []);

  const toggle = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }

    const SpeechRec = getSpeechConstructor();
    if (!SpeechRec) {
      setNotice("Voice typing isn't supported here — type instead.");
      window.setTimeout(() => setNotice(null), 3200);
      return;
    }

    setNotice(null);
    try {
      const rec = new SpeechRec();
      rec.lang = "en-US";
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (event) => {
        let spoken = "";
        for (let i = 0; i < event.results.length; i += 1) {
          spoken += `${event.results[i][0].transcript} `;
        }
        const trimmed = spoken.trim();
        if (trimmed) callbackRef.current(trimmed);
      };
      rec.onerror = () => {
        setListening(false);
        setNotice("Mic paused — try again or type.");
        window.setTimeout(() => setNotice(null), 2800);
      };
      rec.onend = () => setListening(false);
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setNotice("Mic unavailable — please type instead.");
      window.setTimeout(() => setNotice(null), 2800);
    }
  };

  return { listening, notice, toggle };
}

interface VoiceInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> {
  value: string;
  onValueChange: (next: string) => void;
  wrapperClassName?: string;
}

export const VoiceInput = forwardRef<HTMLInputElement, VoiceInputProps>(
  function VoiceInput(
    {
      value,
      onValueChange,
      className = "",
      wrapperClassName = "",
      disabled,
      maxLength,
      ...rest
    },
    ref,
  ) {
    const { listening, notice, toggle } = useVoiceDictation((spoken) => {
      const combined = `${value} ${spoken}`.trim();
      onValueChange(maxLength ? combined.slice(0, maxLength) : combined);
    });

    return (
      <div className={`w-full ${wrapperClassName}`}>
        <div className="relative flex items-center">
          <input
            ref={ref}
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
            disabled={disabled}
            maxLength={maxLength}
            className={`w-full pr-14 text-base ${className}`}
            {...rest}
          />
          <button
            type="button"
            disabled={disabled}
            onClick={toggle}
            aria-label={listening ? "Stop voice input" : "Start voice input"}
            title={listening ? "Stop listening" : "Tap to speak"}
            className={`absolute right-1.5 flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-95 disabled:opacity-40 ${
              listening
                ? "animate-pulse bg-coral text-white"
                : "border border-border-subtle bg-surface text-ink-secondary hover:text-ink"
            }`}
          >
            {listening ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </button>
        </div>
        {notice && (
          <p className="mt-1 px-1 text-[11px] font-medium text-amber">
            {notice}
          </p>
        )}
      </div>
    );
  },
);

interface VoiceTextareaProps
  extends Omit<
    TextareaHTMLAttributes<HTMLTextAreaElement>,
    "value" | "onChange"
  > {
  value: string;
  onValueChange: (next: string) => void;
  autoGrow?: boolean;
  showCount?: boolean;
  wrapperClassName?: string;
}

export const VoiceTextarea = forwardRef<
  HTMLTextAreaElement,
  VoiceTextareaProps
>(function VoiceTextarea(
  {
    value,
    onValueChange,
    autoGrow = true,
    showCount = false,
    className = "",
    wrapperClassName = "",
    disabled,
    maxLength,
    rows = 3,
    ...rest
  },
  forwardedRef,
) {
  const localRef = useRef<HTMLTextAreaElement | null>(null);

  const setRefs = (el: HTMLTextAreaElement | null) => {
    localRef.current = el;
    if (typeof forwardedRef === "function") {
      forwardedRef(el);
    } else if (forwardedRef) {
      forwardedRef.current = el;
    }
  };

  useEffect(() => {
    if (!autoGrow || !localRef.current) return;
    const el = localRef.current;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }, [value, autoGrow]);

  const { listening, notice, toggle } = useVoiceDictation((spoken) => {
    const combined = `${value} ${spoken}`.trim();
    onValueChange(maxLength ? combined.slice(0, maxLength) : combined);
  });

  return (
    <div className={`w-full ${wrapperClassName}`}>
      <div className="relative">
        <textarea
          ref={setRefs}
          rows={rows}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          disabled={disabled}
          maxLength={maxLength}
          className={`w-full pr-14 text-base ${autoGrow ? "resize-none overflow-y-auto" : "resize-none"} ${className}`}
          {...rest}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={toggle}
          aria-label={listening ? "Stop voice input" : "Start voice input"}
          title={listening ? "Stop listening" : "Tap to speak"}
          className={`absolute right-2 bottom-2.5 flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-95 disabled:opacity-40 ${
            listening
              ? "animate-pulse bg-coral text-white"
              : "border border-border-subtle bg-surface text-ink-secondary hover:text-ink"
          }`}
        >
          {listening ? (
            <MicOff className="h-4 w-4" />
          ) : (
            <Mic className="h-4 w-4" />
          )}
        </button>
      </div>
      {(notice || (showCount && maxLength)) && (
        <div className="mt-1 flex items-center justify-between gap-2 px-1">
          <span className="text-[11px] font-medium text-amber">
            {notice ?? ""}
          </span>
          {showCount && maxLength && (
            <span className="ml-auto text-[11px] tabular-nums text-ink-muted">
              {value.length}/{maxLength}
            </span>
          )}
        </div>
      )}
    </div>
  );
});
