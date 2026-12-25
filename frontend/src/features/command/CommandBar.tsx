import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, CornerDownLeft, FileUp, Loader2, Mic, Square } from 'lucide-react';
import { useDictation } from './useDictation';

interface CommandBarProps {
  busy: boolean;
  /** On the home screen the bar rests in the middle until the person starts exploring. */
  centered: boolean;
  onSubmit: (text: string) => void;
  onFiles: (files: File[]) => void;
}

const SUGGESTIONS = [
  { label: 'Run a security scan', text: 'Run a scan' },
  { label: 'Review waiting fixes', text: 'Show fixes' },
  { label: 'What should we fix first?', text: 'What should we fix first, and why?' },
];

export const CommandBar: React.FC<CommandBarProps> = ({ busy, centered, onSubmit, onFiles }) => {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement | null>(null);
  const picker = useRef<HTMLInputElement | null>(null);
  const root = useRef<HTMLDivElement | null>(null);
  const voice = useDictation((heard) => {
    setText(heard);
    input.current?.focus();
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const editing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement | null)?.tagName ?? '');
      if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !editing)) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    const onPress = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPress);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPress);
    };
  }, []);

  const send = (value: string) => {
    const clean = value.trim();
    if (!clean || busy) return;
    voice.stop();
    setText('');
    setOpen(false);
    input.current?.blur();
    onSubmit(clean);
  };

  const listening = voice.status === 'listening';
  const showList = open && !text && !listening && !centered;

  return (
    <div
      className={`command-dock fixed inset-x-0 bottom-0 lg:left-(--sidebar) xl:right-(--drawer) z-30 px-3 sm:px-6 pb-4 sm:pb-5 pointer-events-none ${
        centered ? 'is-centered' : ''
      }`}
    >
      <div ref={root} className="pointer-events-auto relative mx-auto max-w-2xl">
        {voice.message && (
          <p role="status" className="glass absolute inset-x-0 bottom-full mb-2 rounded-2xl px-4 py-3 text-sm text-ink">
            {voice.message}
          </p>
        )}
        {showList && !voice.message && (
          <div className="glass absolute inset-x-0 bottom-full mb-2 rounded-2xl p-1.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => send(s.text)}
                className="w-full flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm text-ink hover:bg-ink/6 cursor-pointer"
              >
                {s.label}
                <CornerDownLeft className="size-4 text-muted" />
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
          className={`command-bar flex items-center gap-1.5 rounded-full bg-surface border p-2 ${
            listening ? 'border-accent' : 'border-line'
          }`}
        >
          <input
            ref={picker}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = '';
              if (files.length) onFiles(files);
            }}
          />
          <button
            type="button"
            onClick={() => picker.current?.click()}
            disabled={busy}
            aria-label="Choose code files to scan"
            title="Scan files from your computer"
            className="size-11 shrink-0 grid place-items-center rounded-full text-ink-2 hover:bg-ink/6 hover:text-ink cursor-pointer disabled:opacity-50"
          >
            <FileUp className="size-5" />
          </button>
          <input
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setOpen(false);
                input.current?.blur();
              }
            }}
            aria-label="Ask NETRA or give a command"
            placeholder={listening ? 'Listening… speak now' : busy ? 'NETRA is working…' : 'Ask NETRA or give a command'}
            className="bare flex-1 min-w-0 h-11 bg-transparent px-1 text-base text-ink placeholder-muted"
          />
          <kbd className="hidden md:block shrink-0 rounded-md border border-line px-1.5 py-0.5 text-2xs text-muted" aria-hidden="true">
            Ctrl K
          </kbd>
          <button
            type="button"
            onClick={voice.toggle}
            aria-pressed={listening}
            aria-label={listening ? 'Stop listening' : 'Speak a command'}
            title={listening ? 'Stop listening' : 'Speak a command'}
            className={`relative size-11 shrink-0 grid place-items-center rounded-full cursor-pointer transition-colors ${
              listening ? 'mic-live bg-accent text-on-accent' : 'bg-accent/12 text-accent hover:bg-accent/20'
            }`}
          >
            {listening ? <Square className="size-4 fill-current" /> : <Mic className="size-5" />}
          </button>
          <button
            type="submit"
            disabled={busy || !text.trim()}
            aria-label="Send"
            className="size-11 shrink-0 grid place-items-center rounded-full bg-ink text-canvas cursor-pointer transition-opacity disabled:opacity-35 disabled:cursor-default"
          >
            {busy ? <Loader2 className="size-5 animate-spin" /> : <ArrowUp className="size-5" />}
          </button>
        </form>

        {centered && (
          <div className="mt-3 hidden sm:flex flex-wrap justify-center gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s.label}
                type="button"
                disabled={busy}
                onClick={() => send(s.text)}
                className="glass rounded-full px-4 h-9 text-[13px] font-medium text-ink cursor-pointer hover:bg-surface"
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
