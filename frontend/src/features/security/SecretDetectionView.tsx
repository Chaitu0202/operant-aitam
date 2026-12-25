import React, { useState } from 'react';
import type { WorkspaceState } from '../../types/netra';

export const SecretDetectionView: React.FC<{
  state: WorkspaceState;
  onSelectEmployee: (id: string) => void;
}> = ({ state, onSelectEmployee }) => {
  const [filter, setFilter] = useState<'all' | 'verified' | 'false_positive'>('all');
  const rows = state.findings.filter((f) => {
    if (filter === 'verified') return f.verificationStatus === 'verified_true_positive';
    if (filter === 'false_positive') return f.verificationStatus === 'false_positive';
    return true;
  });

  return (
    <div className="space-y-6 pb-10">
      <div className="border-b border-line pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="page-title">
            Secrets
          </h1>
          <p className="text-xs text-ink-2 mt-1">
            Every issue from the latest scan. Key values are always hidden.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-md bg-sunken border border-line self-start">
          {(
            [
              { id: 'all', label: `All (${state.findings.length})` },
              { id: 'verified', label: `Real (${state.findings.filter((f) => f.verificationStatus === 'verified_true_positive').length})` },
              { id: 'false_positive', label: `Examples (${state.findings.filter((f) => f.verificationStatus === 'false_positive').length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                filter === t.id
                  ? 'bg-surface text-ink'
                  : 'text-ink-2'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-surface border border-line rounded-lg divide-y divide-line">
        {rows.map((f) => {
          const owner = state.employees.find((e) => e.id === f.assignedEmployeeId);
          return (
            <div key={f.id} className="px-6 py-4 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {f.title}
                  </p>
                  <p className="text-xs font-mono text-ink-2 mt-0.5">
                    {f.filePath}{f.lineNumber > 0 ? `:${f.lineNumber}` : ''} · {f.detectionMethod}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs shrink-0">
                  <span
                    className={`font-medium capitalize ${
                      f.severity === 'critical'
                        ? 'text-danger'
                        : f.severity === 'high' || f.severity === 'medium'
                        ? 'text-warn'
                        : 'text-accent'
                    }`}
                  >
                    {f.severity}
                  </span>
                  <span className="font-mono text-ink tabular-nums">
                    {f.confidence}% sure
                  </span>
                </div>
              </div>

              <div className="rounded bg-sunken border border-line px-3.5 py-2 text-xs font-mono text-ink-2 overflow-x-auto">
                {f.maskedPreview}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-2">
                <span>{f.verificationReason}</span>
                <div className="flex items-center gap-3">
                  {f.correlatedIds.length > 0 && (
                    <span className="text-accent font-mono text-2xs">
                      Also in {f.correlatedIds.join(', ')}
                    </span>
                  )}
                  {owner && (
                    <button
                      type="button"
                      onClick={() => onSelectEmployee(owner.id)}
                      className="text-xs font-medium text-accent hover:underline cursor-pointer"
                    >
                      {owner.name}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
