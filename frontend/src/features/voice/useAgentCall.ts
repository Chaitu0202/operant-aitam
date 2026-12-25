import { useCallback, useEffect, useRef, useState } from 'react';
import type { BolnaWebCall } from '@bolna/web-call';

export type CallPhase = 'connecting' | 'listening' | 'thinking' | 'speaking' | 'ended';

/** Live values read every frame by the orb and the 3D office, without re-rendering React. */
export interface CallSignal {
  employeeId: string;
  phase: CallPhase;
  /** Loudness from 0 to 1. */
  agent: number;
  mic: number;
}

export interface CallLine {
  id: string;
  who: 'you' | 'agent';
  text: string;
}

export interface CallPerson {
  id: string;
  name: string;
  role: string;
}

export interface AgentCall {
  person: CallPerson;
  demo: boolean;
  phase: CallPhase;
  lines: CallLine[];
  muted: boolean;
  startedAt: number | null;
  error: string | null;
  signal: CallSignal;
}

export interface CallContext {
  critical: number;
  fixes: number;
}

const ERRORS: Record<string, string> = {
  microphone_denied: 'The microphone is blocked. Allow it in your browser’s site settings, then call again.',
  connect_failed: 'The call could not connect. Check the internet connection and try again.',
  call_rejected: 'Bolna declined the call. Check that the agent is saved and active, then try again.',
  autoplay_blocked: 'The browser blocked the sound. Press Call again.',
};

interface Recogniser {
  interimResults: boolean;
  lang: string;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
}

/** Follows the microphone's loudness. Returns a function that releases it. */
async function followMic(onLevel: (level: number) => void): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const audio = new AudioContext();
  const analyser = audio.createAnalyser();
  analyser.fftSize = 512;
  audio.createMediaStreamSource(stream).connect(analyser);
  const data = new Float32Array(analyser.fftSize);
  const timer = window.setInterval(() => {
    analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (const v of data) sum += v * v;
    onLevel(Math.min(1, Math.sqrt(sum / data.length) * 7));
  }, 50);
  return () => {
    window.clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
    void audio.close();
  };
}

/** Reads text aloud with the browser's voice, reporting an approximate loudness and the words so far. */
async function speakAloud(
  text: string, aloud: boolean, stopped: () => boolean, onFrame: (level: number, shown: string) => void,
): Promise<void> {
  const length = 500 + text.length * 62;
  let spoken = !aloud || !window.speechSynthesis;
  if (!spoken) {
    const voice = new SpeechSynthesisUtterance(text);
    voice.lang = /[\u0900-\u097F]/.test(text) ? 'hi-IN' : 'en-IN';
    voice.onend = () => { spoken = true; };
    voice.onerror = () => { spoken = true; };
    window.speechSynthesis.speak(voice);
  }
  const began = performance.now();
  while (!stopped()) {
    const t = performance.now() - began;
    if ((t > length && spoken) || t > length * 2.5) break;
    // Rises and falls like syllables, with short gaps between words.
    const level = Math.max(0, 0.25 + 0.4 * Math.sin(t / 58) + 0.3 * Math.sin(t / 143 + 1)) * (Math.sin(t / 610) > -0.8 ? 1 : 0.1);
    const space = text.indexOf(' ', Math.floor((t / length) * text.length));
    onFrame(Math.min(1, level), t >= length || space < 0 ? text : text.slice(0, space));
    await wait(60);
  }
  onFrame(0, text);
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export function useAgentCall() {
  const [call, setCall] = useState<AgentCall | null>(null);
  const hangUp = useRef<(() => void) | null>(null);
  const bolna = useRef<BolnaWebCall | null>(null);
  const mutedRef = useRef(false);
  const hearing = useRef<Recogniser | null>(null);

  const patch = useCallback((signal: CallSignal, change: Partial<AgentCall>) => {
    if (change.phase) signal.phase = change.phase;
    // Ignores late events from a call that has been replaced or closed.
    setCall((c) => (c && c.signal === signal ? { ...c, ...change } : c));
  }, []);

  const open = (person: CallPerson, demo: boolean): CallSignal => {
    hangUp.current?.();
    mutedRef.current = false;
    const signal: CallSignal = { employeeId: person.id, phase: 'connecting', agent: 0, mic: 0 };
    setCall({ person, demo, phase: 'connecting', lines: [], muted: false, startedAt: null, error: null, signal });
    return signal;
  };

  const end = useCallback(() => hangUp.current?.(), []);
  const close = useCallback(() => {
    hangUp.current?.();
    setCall(null);
  }, []);
  useEffect(() => () => hangUp.current?.(), []);

  const startBolna = useCallback(async (person: CallPerson, context: CallContext, signal: CallSignal) => {
    let finished = false;
    let reason: string | null = null;
    let timer = 0;
    let releaseMic: (() => void) | null = null;
    let live: BolnaWebCall | null = null;

    const finish = (error: string | null) => {
      if (finished) return;
      finished = true;
      window.clearInterval(timer);
      releaseMic?.();
      signal.agent = 0;
      signal.mic = 0;
      if (hangUp.current === stop) hangUp.current = null;
      if (bolna.current === live) bolna.current = null;
      patch(signal, { phase: 'ended', error });
    };
    const stop = () => {
      void live?.stop();
      finish(null);
    };
    hangUp.current = stop;

    const listenToMic = async () => {
      try {
        releaseMic = await followMic((level) => { signal.mic = mutedRef.current || finished ? 0 : level; });
        if (finished) releaseMic();
      } catch {
        // The call still works; only the microphone animation is missing.
      }
    };

    try {
      const { BolnaWebCall: Client } = await import('@bolna/web-call');
      if (finished) return;
      live = new Client({
        transcript: 'interim',
        getSession: async () => {
          const res = await fetch('/api/voice/session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              user_data: {
                employee_name: person.name,
                employee_role: person.role,
                critical_issues: context.critical,
                fixes_waiting: context.fixes,
              },
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            reason = data.error;
            throw new Error(data.error);
          }
          return data;
        },
      });
      bolna.current = live;
      let agentHeard = 0;
      let micHeard = 0;
      let lastSpeaker: CallLine['who'] = 'agent';
      live.on('media-permission', () => void listenToMic());
      live.on('volume-level', (level) => {
        signal.agent = Math.min(1, level);
        if (level > 0.03) agentHeard = performance.now();
      });
      live.on('transcript', () => {
        const lines = live!.getTranscript().map((l) => ({
          id: String(l.id), who: l.role === 'user' ? 'you' as const : 'agent' as const, text: l.text ?? '',
        }));
        lastSpeaker = lines.at(-1)?.who ?? 'agent';
        patch(signal, { lines });
      });
      live.on('call-start', () => {
        patch(signal, { phase: 'listening', startedAt: Date.now() });
        timer = window.setInterval(() => {
          const now = performance.now();
          if (signal.mic > 0.12) micHeard = now;
          const phase: CallPhase = now - agentHeard < 450
            ? 'speaking'
            : lastSpeaker === 'you' && now - micHeard > 700 ? 'thinking' : 'listening';
          if (phase !== signal.phase) patch(signal, { phase });
        }, 100);
      });
      live.on('call-end', ({ reason: why }) => finish(why === 'failed' ? ERRORS.connect_failed : null));
      live.on('error', (e) => {
        if (e.code === 'at_capacity') {
          reason = e.scope === 'not_enabled'
            ? 'Browser calls are not enabled on your Bolna account. Ask Bolna support to turn them on.'
            : 'All of your Bolna call lines are busy. Try again shortly.';
        }
        finish(reason ?? ERRORS[e.code] ?? e.message);
      });
      await live.start();
    } catch (err) {
      finish(reason ?? (err instanceof Error && err.message ? err.message : ERRORS.connect_failed));
    }
  }, [patch]);

  /** Speech becomes text in the browser, Gemini answers, and the browser reads the answer aloud. */
  const startGemini = useCallback(async (person: CallPerson, signal: CallSignal) => {
    let finished = false;
    let releaseMic: (() => void) | null = null;
    const finish = (error: string | null) => {
      if (finished) return;
      finished = true;
      hearing.current?.abort();
      hearing.current = null;
      releaseMic?.();
      window.speechSynthesis?.cancel();
      signal.agent = 0;
      signal.mic = 0;
      if (hangUp.current === stop) hangUp.current = null;
      patch(signal, { phase: 'ended', error });
    };
    const stop = () => finish(null);
    hangUp.current = stop;

    const w = window as unknown as Record<string, (new () => Recogniser) | undefined>;
    const Speech = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Speech) return finish('This browser cannot listen to speech. Open NETRA in Chrome or Edge to talk.');
    try {
      releaseMic = await followMic((level) => {
        signal.mic = finished || mutedRef.current || signal.phase !== 'listening' ? 0 : level;
      });
    } catch {
      return finish(ERRORS.microphone_denied);
    }
    if (finished) return releaseMic();

    let lines: CallLine[] = [];
    let count = 0;
    const say = async (text: string) => {
      const id = String(++count);
      patch(signal, { phase: 'speaking' });
      await speakAloud(text, true, () => finished, (level, shown) => {
        if (finished) return;
        signal.agent = level;
        if (lines.find((l) => l.id === id)?.text === shown) return;
        lines = [...lines.filter((l) => l.id !== id), { id, who: 'agent', text: shown }];
        patch(signal, { lines });
      });
    };
    /** Waits for one spoken sentence; empty when nothing was said. */
    const hear = () => new Promise<string>((done) => {
      const id = String(++count);
      let heard = '';
      const rec = new Speech();
      rec.interimResults = true;
      rec.lang = navigator.language || 'en-IN';
      rec.onresult = (e) => {
        heard = Array.from(e.results, (r) => r[0].transcript).join('').trim();
        if (finished || !heard) return;
        lines = [...lines.filter((l) => l.id !== id), { id, who: 'you', text: heard }];
        patch(signal, { lines });
      };
      rec.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') finish(ERRORS.microphone_denied);
        else if (e.error === 'network') finish('Speech recognition could not be reached. Check the internet connection, or use Chrome or Edge.');
      };
      rec.onend = () => {
        hearing.current = null;
        done(heard);
      };
      hearing.current = rec;
      rec.start();
    });

    patch(signal, { startedAt: Date.now() });
    const first = person.name.charAt(0) + person.name.slice(1).toLowerCase();
    await say(`Hello, this is ${first}. How can I help?`);
    let silent = 0;
    while (!finished) {
      patch(signal, { phase: 'listening' });
      if (mutedRef.current) {
        await wait(150);
        continue;
      }
      const began = performance.now();
      const heard = await hear();
      if (finished) return;
      if (!heard) {
        if (mutedRef.current) continue;
        silent += 1;
        if (silent >= 5) {
          await say('I will let you go for now. Call me any time.');
          return stop();
        }
        // Some browsers stop at once when they cannot listen; avoid a busy loop.
        await wait(performance.now() - began < 800 ? 800 : 100);
        continue;
      }
      silent = 0;
      patch(signal, { phase: 'thinking' });
      try {
        const res = await fetch('/api/voice/reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            employeeId: person.id,
            turns: lines.slice(-20).map((l) => ({ who: l.who, text: l.text.slice(0, 1000) })),
          }),
        });
        const data = await res.json();
        if (!res.ok) return finish(data.error);
        if (!finished) await say(data.text);
      } catch {
        return finish('NETRA could not be reached. Check that the server is running.');
      }
    }
  }, [patch]);

  const start = useCallback(async (person: CallPerson, context: CallContext) => {
    const signal = open(person, false);
    let closed = false;
    const stop = () => {
      closed = true;
      hangUp.current = null;
      patch(signal, { phase: 'ended' });
    };
    hangUp.current = stop;
    let service: 'bolna' | 'gemini' | null = null;
    let error = 'Talking needs a Gemini key. Add GEMINI_API_KEY to the .env file, save it and call again.';
    try {
      ({ service } = await (await fetch('/api/voice/status')).json());
    } catch {
      error = 'NETRA could not be reached. Check that the server is running.';
    }
    if (closed || hangUp.current !== stop) return;
    if (service === 'gemini') return startGemini(person, signal);
    if (service === 'bolna') return startBolna(person, context, signal);
    hangUp.current = null;
    patch(signal, { phase: 'ended', error });
  }, [patch, startBolna, startGemini]);

  /** A scripted conversation for showing the visuals without an AI key. */
  const startDemo = useCallback(async (person: CallPerson, context: CallContext) => {
    const signal = open(person, true);
    let finished = false;
    const stop = () => {
      if (finished) return;
      finished = true;
      window.speechSynthesis?.cancel();
      signal.agent = 0;
      signal.mic = 0;
      if (hangUp.current === stop) hangUp.current = null;
      patch(signal, { phase: 'ended' });
    };
    hangUp.current = stop;
    const issues = `${context.critical} critical ${context.critical === 1 ? 'issue' : 'issues'}`;
    const fixes = `${context.fixes} ${context.fixes === 1 ? 'fix is' : 'fixes are'}`;
    const script: [CallLine['who'], string][] = [
      ['agent', `Hello, this is ${person.name.charAt(0) + person.name.slice(1).toLowerCase()}. How can I help?`],
      ['you', 'What needs my attention today?'],
      ['agent', `You have ${issues} open. ${fixes} ready for your review.`],
      ['you', 'Where should I start?'],
      ['agent', 'Start with the exposed cloud key. Replace it first, then approve the fix on the Fixes page.'],
    ];
    const lines: CallLine[] = [];
    await wait(1400);
    if (finished) return;
    patch(signal, { startedAt: Date.now() });

    for (const [i, [who, text]] of script.entries()) {
      patch(signal, { phase: who === 'agent' ? 'speaking' : 'listening' });
      lines.push({ id: String(i), who, text: '' });
      await speakAloud(text, who === 'agent', () => finished, (level, shown) => {
        if (finished) return;
        signal[who === 'agent' ? 'agent' : 'mic'] = level;
        if (shown === lines[i].text) return;
        lines[i] = { ...lines[i], text: shown };
        patch(signal, { lines: [...lines] });
      });
      if (finished) return;
      signal.agent = 0;
      signal.mic = 0;
      lines[i] = { ...lines[i], text };
      patch(signal, { lines: [...lines], phase: who === 'you' ? 'thinking' : 'listening' });
      await wait(who === 'you' ? 1100 : 600);
      if (finished) return;
    }
    stop();
  }, [patch]);

  const toggleMute = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    bolna.current?.setMuted(mutedRef.current);
    if (mutedRef.current) hearing.current?.abort();
    setCall((c) => (c ? { ...c, muted: mutedRef.current } : c));
  }, []);

  return { call, start, startDemo, end, close, toggleMute };
}
