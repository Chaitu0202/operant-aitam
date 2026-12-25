import type React from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { WorkspaceState } from '../../types/netra';

export const RiskIntelligenceView: React.FC<{ state: WorkspaceState }> = ({ state }) => {
  const byCategory = [
    { category: 'Secrets', count: state.findings.filter((f) => f.category === 'secret' && f.verificationStatus !== 'false_positive').length },
    { category: 'Code', count: state.findings.filter((f) => f.category === 'code_pattern').length },
    { category: 'Infrastructure', count: state.findings.filter((f) => f.category === 'infrastructure').length },
    { category: 'Personal data', count: state.findings.filter((f) => f.category === 'sensitive_data').length },
    { category: 'Git history', count: state.findings.filter((f) => f.category === 'git_history').length },
  ];

  const correlated = state.findings.filter((f) => f.correlatedIds.length > 0);
  const scopeCounts = new Map<string, number>();
  state.findings
    .filter((f) => f.verificationStatus !== 'false_positive')
    .forEach((f) => f.exposureScope.forEach((s) => scopeCounts.set(s, (scopeCounts.get(s) ?? 0) + 1)));

  return (
    <div className="space-y-6 pb-10">
      <div className="border-b border-line pb-5">
        <h1 className="page-title">
          Risk
        </h1>
        <p className="text-xs text-ink-2 mt-1">
          Where the open issues are and what they could affect.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-surface border border-line rounded-lg p-6">
          <h2 className="font-display text-base font-semibold text-ink mb-4">
            Issues by type
          </h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCategory} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={'var(--line)'} vertical={false} />
                <XAxis dataKey="category" tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="count" fill={'var(--accent)'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-surface border border-line rounded-lg p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              What's affected
            </h2>
            <p className="text-xs text-ink-2 mt-0.5">Checked by Drishti</p>
          </div>
          <div className="divide-y divide-line">
            {Array.from(scopeCounts.entries()).sort((a, b) => b[1] - a[1]).map(([scope, count]) => (
              <div key={scope} className="py-2.5 flex items-center justify-between text-xs">
                <span className="text-ink font-medium">{scope}</span>
                <span className="font-mono tabular-nums text-ink-2">
                  {count} issue{count === 1 ? '' : 's'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-surface border border-line rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-line">
          <h2 className="font-display text-base font-semibold text-ink">
            Credentials used in more than one place ({correlated.length})
          </h2>
        </div>
        <div className="divide-y divide-line">
          {correlated.length === 0 ? (
            <p className="p-6 text-xs text-ink-2">No credential is used in more than one place.</p>
          ) : (
            correlated.map((f) => (
              <div key={f.id} className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-mono text-accent mr-2">{f.id}</span>
                  <span className="font-medium text-ink">{f.title}</span>
                  <span className="text-muted ml-2 font-mono">{f.filePath}:{f.lineNumber}</span>
                </div>
                <span className="font-mono text-ink-2">
                  Same as {f.correlatedIds.join(', ')}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
