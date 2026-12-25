import type React from 'react';
import type { WorkspaceState } from '../../types/netra';

export const AuditLogsView: React.FC<{ state: WorkspaceState }> = ({ state }) => (
  <div className="space-y-6 pb-10">
    <div className="border-b border-line pb-5">
      <h1 className="page-title">
        Audit log
      </h1>
      <p className="text-xs text-ink-2 mt-1">
        Who did what, and when.
      </p>
    </div>

    <div className="bg-surface border border-line rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-line text-2xs font-medium text-ink-2">
              <th className="px-6 py-3">Time</th>
              <th className="px-4 py-3">Who</th>
              <th className="px-4 py-3">What happened</th>
              <th className="px-4 py-3">Where</th>
              <th className="px-6 py-3">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {state.auditLogs.map((log) => (
              <tr key={log.id}>
                <td className="px-6 py-3 text-2xs font-mono text-muted whitespace-nowrap">{log.timestamp.slice(0, 16)}</td>
                <td className="px-4 py-3 text-xs font-medium text-ink whitespace-nowrap">{log.actor}</td>
                <td className="px-4 py-3">
                  <p className="text-xs font-medium text-ink">{log.action}</p>
                  <p className="text-2xs text-muted mt-0.5">{log.detail}</p>
                </td>
                <td className="px-4 py-3 text-2xs font-mono text-ink-2 whitespace-nowrap">{log.target}</td>
                <td className="px-6 py-3 text-xs font-medium text-ink-2">{{ allowed: 'Done', masked: 'Keys hidden', escalated: 'Needs review', rejected: 'Rejected' }[log.outcome as string] ?? log.outcome}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </div>
);
