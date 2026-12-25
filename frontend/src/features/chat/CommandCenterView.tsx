import React, { useEffect, useRef } from 'react';
import { ArrowRight, Check, Clock, ShieldAlert, AlertCircle } from 'lucide-react';
import type { NavigationSection, WorkspaceState } from '../../types/netra';

interface CommandCenterViewProps {
  state: WorkspaceState;
  /** The question being answered right now, shown before the server replies. */
  pending: string | null;
  onNavigate: (section: NavigationSection) => void;
  onSelectEmployee: (employeeId: string) => void;
}

export const CommandCenterView: React.FC<CommandCenterViewProps> = ({
  state,
  pending,
  onNavigate,
  onSelectEmployee,
}) => {
  const endRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [pending, state.commandHistory.length]);

  const latestInv = state.investigations[0];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Main Conversational Orchestration Thread */}
      <section className="xl:col-span-8 flex flex-col bg-surface border border-line rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-4">
          <div>
            <h1 className="page-title">
              Chat
            </h1>
            <p className="text-xs text-ink-2 mt-0.5">
              Ask questions or hand work to the team. </p>
          </div>
          <span className="text-2xs font-mono text-ink-2 shrink-0">
            Secrets stay hidden
          </span>
        </div>

        {/* Message stream */}
        <div className="px-4 sm:px-6 py-6 space-y-6">
          {state.commandHistory.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[78%] rounded-lg bg-ink text-canvas px-4 py-3">
                    <p className="text-sm leading-relaxed">{msg.content}</p>
                    <p className="text-2xs text-canvas/75 mt-1.5 text-right font-mono">{msg.timestamp}</p>
                  </div>
                </div>
              );
            }

            if (msg.role === 'error') {
              return (
                <div key={msg.id} className="flex items-start gap-3 rounded-lg border border-danger/30 bg-danger/8 px-4 py-3 text-xs text-danger">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium">{msg.content}</p>
                    <p className="mt-1 text-ink-2">Opening pages, finding people and running scans work without AI. Try “run a scan” or “show fixes”.</p>
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="space-y-4">
                <div className="border border-line rounded-lg p-5 bg-sunken/60">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-display text-xs font-semibold text-accent">
                      NETRA
                    </span>
                    <span className="text-2xs font-mono text-muted">
                      {msg.investigationId ? `${msg.investigationId} · ` : ''}{msg.timestamp}
                    </span>
                  </div>

                  <p className="text-sm text-ink leading-relaxed">{msg.content}</p>

                  {/* Delegated agents row */}
                  {msg.delegatedEmployeeIds && msg.delegatedEmployeeIds.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-line">
                      <p className="text-2xs font-medium text-ink-2 mb-2">
                        Who helped
                      </p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {msg.delegatedEmployeeIds.slice(0, 8).map((id) => {
                          const emp = state.employees.find((e) => e.id === id);
                          if (!emp) return null;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => onSelectEmployee(emp.id)}
                              className="text-xs font-medium text-accent hover:underline cursor-pointer"
                            >
                              {emp.name}
                            </button>
                          );
                        })}
                        {msg.delegatedEmployeeIds.length > 8 && (
                          <span className="text-xs text-muted">
                            +{msg.delegatedEmployeeIds.length - 8} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Recommendations */}
                  {msg.recommendations && msg.recommendations.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-line">
                      <p className="text-2xs font-medium text-ink-2 mb-1.5">
                        Next steps
                      </p>
                      <ul className="space-y-1">
                        {msg.recommendations.map((rec, i) => (
                          <li key={i} className="text-xs text-ink-2 flex gap-2">
                            <span className="text-accent shrink-0">{i + 1}.</span>
                            <span>{rec}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Human approval prompt */}
                  {msg.approvalPrompt && (
                    <div className="mt-4 pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs text-warn">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>Approval required: {msg.approvalPrompt.title}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('remediation')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-ink text-canvas hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                      >
                        <span>Review Patch</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {pending && (
            <>
              <div className="flex justify-end">
                <p className="max-w-[78%] rounded-2xl bg-ink text-canvas px-4 py-3 text-sm leading-relaxed">{pending}</p>
              </div>
              <p className="text-sm text-ink-2 animate-pulse">NETRA is asking the team…</p>
            </>
          )}
          <div ref={endRef} className="scroll-mb-32" />
        </div>

      </section>

      {/* Right Rail: Live Delegation Trace for Active Investigation */}
      <aside className="xl:col-span-4 bg-surface border border-line rounded-lg overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-line">
          <p className="text-2xs font-mono text-muted">{latestInv?.id ?? 'Active Execution'}</p>
          <h2 className="font-display text-sm font-semibold text-ink mt-0.5 line-clamp-2">
            {latestInv?.title ?? 'No active investigation'}
          </h2>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-line">
          {(latestInv?.steps ?? []).map((step) => {
            const emp = state.employees.find((e) => e.id === step.employeeId);
            return (
              <div
                key={step.id}
                onClick={() => emp && onSelectEmployee(emp.id)}
                className="px-5 py-3.5 hover:bg-sunken transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="mt-0.5 shrink-0">
                      {step.status === 'completed' ? (
                        <Check className="w-3.5 h-3.5 text-accent" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 text-warn" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-ink">
                        {step.action}
                      </p>
                      <p className="text-2xs text-ink-2 mt-0.5">
                        {emp ? `${emp.name} · ${emp.designation}` : step.employeeId}
                      </p>
                    </div>
                  </div>
                  <span className="text-2xs font-mono text-muted shrink-0">{step.durationLabel}</span>
                </div>
                <p className="text-2xs text-muted mt-1.5 pl-6 leading-relaxed">
                  {step.outputSummary}
                </p>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3.5 border-t border-line bg-sunken flex items-center justify-between">
          <span className="text-2xs text-ink-2">See the team at work</span>
          <button
            type="button"
            onClick={() => onNavigate('office')}
            className="text-xs font-medium text-accent hover:underline cursor-pointer"
          >
            Open office
          </button>
        </div>
      </aside>
    </div>
  );
};
