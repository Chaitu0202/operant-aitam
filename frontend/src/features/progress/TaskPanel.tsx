import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import type { AIEmployee } from '../../types/netra';
import type { Task } from './useTask';

interface TaskPanelProps {
  task: Task;
  employees: AIEmployee[];
  onSelectEmployee: (id: string) => void;
  onClose: () => void;
  onRetry: () => void;
  onReview: () => void;
  onOpenChat: () => void;
}

const Seconds: React.FC<{ from: number }> = ({ from }) => {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, []);
  return <span className="tabular-nums">{Math.max(0, Math.floor((now - from) / 1000))}s</span>;
};

const Face: React.FC<{ name: string; state: 'active' | 'done' | 'waiting' }> = ({ name, state }) => (
  <span
    className={`relative size-9 shrink-0 grid place-items-center rounded-full text-sm font-semibold transition-colors duration-300 ${
      state === 'waiting' ? 'bg-ink/8 text-muted' : 'bg-accent text-canvas'
    }`}
  >
    {state === 'active' && <span className="absolute inset-0 rounded-full bg-accent/50 motion-safe:animate-ping" />}
    <span className="relative">{state === 'done' ? <Check className="size-4" /> : name.charAt(0)}</span>
  </span>
);

/** Live progress beside the office: who is working, how far along, then the answer. */
export const TaskPanel: React.FC<TaskPanelProps> = ({
  task, employees, onSelectEmployee, onClose, onRetry, onReview, onOpenChat,
}) => {
  const { phase, steps, finished } = task;
  const person = (id: string) => employees.find((e) => e.id === id);
  const body = useRef<HTMLDivElement | null>(null);
  const now = useRef<HTMLLIElement | null>(null);

  useEffect(() => {
    const box = body.current;
    if (!box) return;
    if (phase === 'done' || phase === 'error') box.scrollTo({ top: 0 });
    else if (now.current) box.scrollTo({ top: now.current.offsetTop - box.clientHeight / 2, behavior: 'smooth' });
  }, [phase, finished]);

  const coordinator = person('EMP-12')?.name ?? 'NETRA';
  const status = {
    thinking: task.kind === 'scan' ? 'Scanning your files' : `${coordinator} is working on your question`,
    showing: `${person(steps[finished]?.employeeId)?.name ?? 'The team'}, ${Math.min(finished + 1, steps.length)} of ${steps.length}`,
    done: steps.length > 1 ? `Done. ${steps.length} people helped` : 'Done',
    error: 'Not finished',
  }[phase];

  return (
    <section
      aria-label="Task progress"
      data-task-panel
      className="glass absolute z-10 inset-x-3 top-3 sm:left-auto sm:right-5 sm:top-18 sm:w-92 rounded-2xl flex flex-col overflow-hidden max-h-[52%] sm:max-h-[calc(100%-11rem)]"
    >
      <header className="shrink-0 px-4 sm:px-5 pt-4">
        <div className="flex items-start gap-3">
          <h2 className="flex-1 min-w-0 font-display text-base font-semibold leading-snug text-ink line-clamp-2">{task.title}</h2>
          <button type="button" onClick={onClose} className="icon-btn -mr-2 -mt-1.5 shrink-0" aria-label="Close progress">
            <X className="size-5" />
          </button>
        </div>
        <div className="mt-1 flex items-center justify-between gap-3 text-[13px] text-ink-2">
          <p role="status">{status}</p>
          {phase === 'thinking' && <Seconds from={task.startedAt} />}
        </div>
        <div
          role="progressbar"
          aria-label="Progress"
          aria-valuemin={0}
          aria-valuemax={steps.length || undefined}
          aria-valuenow={phase === 'thinking' ? undefined : finished}
          className="mt-3 h-1.5 rounded-full bg-ink/10 overflow-hidden"
        >
          <div
            className={`h-full rounded-full ${phase === 'error' ? 'bg-danger' : 'bg-accent'} ${
              phase === 'thinking' ? 'task-waiting w-2/5' : 'transition-[width] duration-500'
            }`}
            style={phase === 'thinking' ? undefined : { width: phase === 'error' ? '100%' : `${((finished + (phase === 'showing' ? 0.5 : 0)) / steps.length) * 100}%` }}
          />
        </div>
      </header>

      <div ref={body} className="relative min-h-0 overflow-y-auto [scrollbar-width:thin] px-4 sm:px-5 py-4 space-y-4">
        {phase === 'error' && (
          <div>
            <p className="text-sm leading-relaxed text-danger">{task.answer}</p>
            <button type="button" onClick={onRetry} className="btn btn-primary mt-3">Try again</button>
          </div>
        )}

        {phase === 'done' && (
          <div className="task-in">
            <p className="text-sm leading-relaxed text-ink whitespace-pre-line">{task.answer}</p>
            {task.next.length > 0 && (
              <>
                <h3 className="mt-3 text-[13px] font-semibold text-ink">Next steps</h3>
                <ol className="mt-1 list-decimal pl-5 space-y-1 text-[13px] leading-relaxed text-ink-2">
                  {task.next.map((n) => <li key={n}>{n}</li>)}
                </ol>
              </>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {task.canReview && (
                <button type="button" onClick={onReview} className="btn btn-primary">Review fixes<ArrowRight className="size-4" /></button>
              )}
              {task.kind === 'question' && (
                <button type="button" onClick={onOpenChat} className="btn btn-quiet">Open in chat</button>
              )}
            </div>
          </div>
        )}

        {phase === 'thinking' && (
          <div className="flex items-center gap-3">
            <Face name={task.kind === 'scan' ? 'N' : coordinator} state="active" />
            <div className="flex-1 space-y-2" aria-hidden="true">
              <span className="block h-2.5 w-3/4 rounded-full bg-ink/10 motion-safe:animate-pulse" />
              <span className="block h-2.5 w-1/2 rounded-full bg-ink/10 motion-safe:animate-pulse" />
            </div>
          </div>
        )}

        {steps.length > 0 && phase !== 'error' && (
          <ol aria-label="Who worked on this" className={`space-y-1 ${phase === 'done' ? 'border-t border-line pt-3' : ''}`}>
            {steps.map((s, i) => {
              const state = i < finished ? 'done' : i === finished && phase === 'showing' ? 'active' : 'waiting';
              const emp = person(s.employeeId);
              return (
                <li key={s.employeeId} ref={state === 'active' ? now : undefined}>
                  <button
                    type="button"
                    onClick={() => onSelectEmployee(s.employeeId)}
                    className={`w-full flex items-start gap-3 rounded-xl px-2 -mx-2 py-2 text-left cursor-pointer transition-colors ${
                      state === 'active' ? 'bg-accent/12' : 'hover:bg-ink/6'
                    }`}
                  >
                    <Face name={emp?.name ?? '?'} state={state} />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm font-medium ${state === 'waiting' ? 'text-ink-2' : 'text-ink'}`}>
                        {emp?.name} <span className="font-normal text-ink-2">{emp?.designation}</span>
                      </span>
                      <span className="block text-[13px] leading-snug text-ink-2">{s.action}</span>
                      {state === 'done' && s.result && <span className="task-in block text-[13px] leading-snug text-ink">{s.result}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
};
