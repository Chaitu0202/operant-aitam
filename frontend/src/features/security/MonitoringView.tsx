import type React from 'react';
import { ago } from '../../lib/ago';
import type { WorkspaceState } from '../../types/netra';

export const MonitoringView: React.FC<{ state: WorkspaceState; onRunScan: () => Promise<void> }> = ({
  state,
  onRunScan,
}) => {
  const monitored = state.connectors.filter((c) => c.monitoring);
  const lastCheck = (id: string, checkedAt?: string) =>
    checkedAt ?? state.repositories.filter((r) => r.source?.connectorId === id).map((r) => r.source!.checkedAt).sort().at(-1);
  return (
    <div className="space-y-6 pb-10">
      <div className="border-b border-line pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">
            Monitoring
          </h1>
          <p className="text-xs text-ink-2 mt-1">
            {monitored.length === 0
              ? 'Nothing is being watched yet. Connect a service on the Integrations page.'
              : `Prahari is watching ${monitored.length} connected ${monitored.length === 1 ? 'service' : 'services'}.`}
          </p>
        </div>
        <button
          type="button"
          onClick={onRunScan}
          className="px-4 py-2 rounded-md text-xs font-medium bg-ink text-canvas hover:opacity-90 transition-opacity cursor-pointer"
        >
          Check now
        </button>
      </div>

      {monitored.length > 0 && <div className="bg-surface border border-line rounded-lg divide-y divide-line">
        {monitored.map((c) => (
          <div key={c.id} className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-ink">{c.name}</p>
              <p className="text-xs text-ink-2 mt-0.5">{c.dataSources}</p>
            </div>
            <div className="text-right text-xs">
              <p className={`font-medium ${c.problem ? 'text-danger' : 'text-accent'}`}>{c.problem ? 'Needs attention' : 'Watching'}</p>
              {lastCheck(c.id, c.checkedAt) && (
                <p className="text-muted font-mono mt-0.5">{c.kind === 'alerts' ? 'Sent' : 'Checked'} {ago(lastCheck(c.id, c.checkedAt)!)}</p>
              )}
            </div>
          </div>
        ))}
      </div>}
    </div>
  );
};
