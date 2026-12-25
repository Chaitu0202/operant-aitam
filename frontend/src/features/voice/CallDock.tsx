import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Phone, PhoneOff, X } from 'lucide-react';
import type { AgentCall, CallPhase } from './useAgentCall';
import { VoiceOrb } from './VoiceOrb';

interface CallDockProps {
  call: AgentCall;
  onEnd: () => void;
  onClose: () => void;
  onMute: () => void;
  onCall: () => void;
  onDemo: () => void;
}

const LABEL: Record<CallPhase, string> = {
  connecting: 'Connecting…',
  listening: 'Listening to you',
  thinking: 'Thinking…',
  speaking: 'Speaking',
  ended: 'Call ended',
};

const Timer: React.FC<{ from: number }> = ({ from }) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const s = Math.max(0, Math.floor((now - from) / 1000));
  return <span className="tabular-nums">{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span>;
};

/** Replaces the command bar while a voice call is open. */
export const CallDock: React.FC<CallDockProps> = ({ call, onEnd, onClose, onMute, onCall, onDemo }) => {
  const { phase, person, lines, error, demo, muted, startedAt, signal } = call;
  const ended = phase === 'ended';
  const log = useRef<HTMLOListElement | null>(null);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [lines]);

  return (
    <div className="fixed inset-x-0 bottom-0 lg:left-(--sidebar) xl:right-(--drawer) z-30 px-3 sm:px-6 pb-4 sm:pb-5 pointer-events-none">
      <section
        aria-label={`Voice call with ${person.name}`}
        className="pointer-events-auto glass mx-auto max-w-2xl rounded-2xl p-4 sm:p-5"
      >
        <div className="flex items-center gap-3 sm:gap-4">
          <VoiceOrb signal={signal} size={76} />
          <div className="min-w-0 flex-1">
            <p className="font-display text-base sm:text-lg font-semibold text-ink truncate">
              {person.name}
              {demo && <span className="tag tag-warn ml-2 align-middle font-sans">Demo</span>}
            </p>
            <p className="text-[13px] text-ink-2 truncate">{person.role}</p>
            <p role="status" className="mt-0.5 flex items-center gap-2 text-sm text-ink">
              {error ? 'Call not connected' : muted && phase === 'listening' ? 'You are muted' : LABEL[phase]}
              {startedAt && !ended && <span className="text-muted"><Timer from={startedAt} /></span>}
            </p>
          </div>
          {ended ? (
            <button type="button" onClick={onClose} className="icon-btn shrink-0" aria-label="Close call">
              <X className="size-5" />
            </button>
          ) : (
            <div className="flex gap-2 shrink-0">
              {!demo && (
                <button
                  type="button"
                  onClick={onMute}
                  aria-pressed={muted}
                  aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
                  className="size-12 grid place-items-center rounded-full border border-line bg-surface text-ink hover:bg-sunken cursor-pointer"
                >
                  {muted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
                </button>
              )}
              <button
                type="button"
                onClick={onEnd}
                aria-label="End call"
                className="size-12 grid place-items-center rounded-full bg-danger text-canvas hover:opacity-90 cursor-pointer"
              >
                <PhoneOff className="size-5" />
              </button>
            </div>
          )}
        </div>

        {error && <p className="mt-3 text-sm leading-relaxed text-danger">{error}</p>}

        {lines.length > 0 && (
          <ol ref={log} className={`mt-3 space-y-1.5 overflow-y-auto [scrollbar-width:thin] border-t border-line pt-3 ${ended ? 'max-h-52' : 'max-h-24'}`}>
            {lines.map((l) => (
              <li key={l.id} className="text-sm sm:text-[15px] leading-relaxed text-ink">
                <span className={`mr-2 text-[13px] font-semibold ${l.who === 'you' ? 'text-info' : 'text-accent'}`}>
                  {l.who === 'you' ? 'You' : person.name}
                </span>
                {l.text}
              </li>
            ))}
          </ol>
        )}

        {ended && (
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={onCall} className="btn btn-primary">
              <Phone className="size-4" />
              {demo ? 'Start a real call' : 'Call again'}
            </button>
            {(demo || error) && (
              <button type="button" onClick={onDemo} className="btn btn-quiet">
                {demo ? 'Replay demo' : 'Play a demo instead'}
              </button>
            )}
          </div>
        )}
        {demo && !ended && (
          <p className="mt-2 text-[13px] text-muted">Scripted example with your browser’s voice. No AI is connected.</p>
        )}
      </section>
    </div>
  );
};
