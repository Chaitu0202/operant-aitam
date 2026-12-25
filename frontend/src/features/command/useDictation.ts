import { useEffect, useRef, useState } from 'react';

interface Recognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
  stop: () => void;
}

const PROBLEMS: Record<string, string> = {
  'not-allowed': 'The microphone is blocked. Allow it in your browser’s site settings, then try again.',
  'service-not-allowed': 'This browser does not allow speech recognition here. Chrome and Edge support it.',
  'audio-capture': 'No microphone was found. Connect one and try again.',
  'no-speech': 'I didn’t hear anything. Tap the mic and try again.',
  network: 'Speech recognition could not be reached. Try Chrome or Edge, or type your command.',
};

/** Turns speech into text with the browser's own recogniser. The person reviews it before sending. */
export function useDictation(onText: (text: string) => void) {
  const [status, setStatus] = useState<'idle' | 'listening'>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const active = useRef<Recognition | null>(null);
  const deliver = useRef(onText);
  deliver.current = onText;

  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), 7000);
    return () => window.clearTimeout(timer);
  }, [message]);

  const stop = () => active.current?.stop();

  const toggle = () => {
    if (active.current) {
      stop();
      return;
    }
    const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
    const Recogniser = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Recogniser) {
      setMessage('This browser has no speech recognition. Use Chrome or Edge, or type your command.');
      return;
    }
    const rec = new Recogniser();
    rec.interimResults = true;
    rec.lang = navigator.language || 'en-US';
    rec.onresult = (e) => deliver.current(Array.from(e.results, (r) => r[0].transcript).join(''));
    rec.onerror = (e) => {
      if (e.error !== 'aborted') setMessage(PROBLEMS[e.error] ?? 'Speech recognition stopped. Try again, or type your command.');
    };
    rec.onend = () => {
      active.current = null;
      setStatus('idle');
    };
    try {
      rec.start();
      active.current = rec;
      setMessage(null);
      setStatus('listening');
    } catch {
      setMessage('The microphone could not start. Try again.');
    }
  };

  return { status, message, toggle, stop };
}
