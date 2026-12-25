import type React from 'react';
import { ArrowRight } from 'lucide-react';
import type { WorkspaceState } from '../../types/netra';

export const InvestigationsView: React.FC<{
  state: WorkspaceState;
  onSelectEmployee: (id: string) => void;
}> = ({ state, onSelectEmployee }) => {
  const inv = state.investigations[0];
  if (!inv) return null;

  return (
    <div className="space-y-6 pb-10">
      <div className="border-b border-line pb-5">
        <p className="text-xs font-mono text-muted">{inv.id} · Started {inv.startedAt}</p>
        <h1 className="page-title">
          {inv.title}
        </h1>
        <p className="text-sm text-ink-2 mt-2 max-w-3xl leading-relaxed">
          {inv.executiveSummary}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Agent-to-agent handoffs */}
        <section className="lg:col-span-7 bg-surface border border-line rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-line">
            <h2 className="font-display text-base font-semibold text-ink">
              Team conversation
            </h2>
          </div>
          <div className="divide-y divide-line">
            {inv.messages.map((m) => {
              const from = state.employees.find((e) => e.id === m.fromEmployeeId);
              const to = state.employees.find((e) => e.id === m.toEmployeeId);
              return (
                <div key={m.id} className="px-6 py-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-medium text-ink">
                      <button
                        type="button"
                        onClick={() => from && onSelectEmployee(from.id)}
                        className="hover:underline cursor-pointer"
                      >
                        {from?.name ?? m.fromEmployeeId}
                      </button>
                      <ArrowRight className="w-3.5 h-3.5 text-muted" />
                      <button
                        type="button"
                        onClick={() => to && onSelectEmployee(to.id)}
                        className="hover:underline cursor-pointer"
                      >
                        {to?.name ?? m.toEmployeeId}
                      </button>
                    </div>
                    <span className="text-2xs font-mono text-muted">{m.timestamp}</span>
                  </div>
                  <p className="text-xs font-medium text-accent">{m.subject}</p>
                  <p className="text-xs text-ink-2 leading-relaxed">{m.message}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Execution pipeline */}
        <section className="lg:col-span-5 bg-surface border border-line rounded-lg overflow-hidden self-start">
          <div className="px-6 py-4 border-b border-line">
            <h2 className="font-display text-base font-semibold text-ink">
              What was done
            </h2>
          </div>
          <div className="divide-y divide-line">
            {inv.steps.map((s) => {
              const emp = state.employees.find((e) => e.id === s.employeeId);
              return (
                <div key={s.id} className="px-6 py-3.5 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-ink">
                      {s.action}
                    </p>
                    <p className="text-2xs text-ink-2 mt-0.5">
                      {emp ? `${emp.name}, ${emp.designation}` : s.employeeId}
                    </p>
                    <p className="text-2xs text-muted mt-1">{s.outputSummary}</p>
                  </div>
                  <span className="text-2xs font-mono text-muted shrink-0">{s.durationLabel}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
