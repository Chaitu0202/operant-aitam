import type React from 'react';
import { Download } from 'lucide-react';
import type { WorkspaceState } from '../../types/netra';

export const ReportsView: React.FC<{ state: WorkspaceState }> = ({ state }) => {
  const real = state.findings.filter((f) => f.verificationStatus !== 'false_positive');
  const open = real.filter((f) => f.status !== 'resolved' && f.status !== 'dismissed');
  const confidence = real.length ? (real.reduce((n, f) => n + f.confidence, 0) / real.length).toFixed(1) : '0';
  const byFile = [...new Set(open.map((f) => f.filePath))]
    .map((file) => ({ file, issues: open.filter((f) => f.filePath === file) }))
    .sort((a, b) => b.issues.length - a.issues.length);
  const exportJson = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      platform: 'NETRA',
      repository: state.repositories[0]?.name,
      summary: {
        workforceSize: state.employees.length,
        findingsTotal: state.findings.length,
        critical: state.findings.filter((f) => f.severity === 'critical').length,
        high: state.findings.filter((f) => f.severity === 'high').length,
        falsePositivesFiltered: state.findings.filter((f) => f.verificationStatus === 'false_positive').length,
        remediationsApplied: state.remediations.filter((r) => r.status === 'applied').length,
      },
      maskedFindings: state.findings,
      auditLogCount: state.auditLogs.length,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `netra-security-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="border-b border-line pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">
            Reports
          </h1>
          <p className="text-xs text-ink-2 mt-1">
            A summary you can share. Key values stay hidden in the download.
          </p>
        </div>
        <button
          type="button"
          onClick={exportJson}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-medium bg-ink text-canvas hover:opacity-90 transition-opacity cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download report</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-surface border border-line rounded-lg p-6">
          <p className="text-xs text-ink-2">Average confidence</p>
          <p className="font-display text-3xl font-semibold tabular-nums text-ink mt-2">
            {confidence}%
          </p>
          <p className="text-xs text-muted mt-1">
            {state.findings.filter((f) => f.verificationStatus === 'false_positive').length} example keys ignored
          </p>
        </div>
        <div className="bg-surface border border-line rounded-lg p-6">
          <p className="text-xs text-ink-2">Fixes approved</p>
          <p className="font-display text-3xl font-semibold tabular-nums text-ink mt-2">
            {state.remediations.filter((r) => r.status === 'applied').length} of {state.remediations.length}
          </p>
          <p className="text-xs text-muted mt-1">Each one needs a person to approve it</p>
        </div>
        <div className="bg-surface border border-line rounded-lg p-6">
          <p className="text-xs text-ink-2">Open issues</p>
          <p className="font-display text-3xl font-semibold tabular-nums text-ink mt-2">
            {open.length}
          </p>
          <p className="text-xs text-muted mt-1">{open.filter((f) => f.severity === 'critical').length} critical</p>
        </div>
      </div>

      <section className="card overflow-hidden">
        <h2 className="section-title px-5 sm:px-6 pt-5 pb-3">Open issues by file</h2>
        <ul className="divide-y divide-line">
          {byFile.map(({ file, issues }) => (
            <li key={file} className="flex items-center justify-between gap-4 px-5 sm:px-6 py-3 text-sm">
              <span className="min-w-0 truncate text-ink">{file}</span>
              <span className="shrink-0 text-[13px] text-ink-2">
                {issues.length} open{issues.some((f) => f.severity === 'critical') ? `, ${issues.filter((f) => f.severity === 'critical').length} critical` : ''}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
