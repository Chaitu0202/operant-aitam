import React, { useState } from 'react';
import { ago } from '../../lib/ago';
import type { ConnectorItem, RepositorySource } from '../../types/netra';

export interface ConnectorActions {
  /** Each returns what went wrong, if anything. */
  onConnect: (connectorId: string, name: string) => Promise<string | undefined>;
  onCheck: (connectorId: string) => Promise<string | undefined>;
  onRemove: (connectorId: string, name: string) => Promise<string | undefined>;
  onToggle: (connectorId: string) => Promise<string | undefined>;
  onScanRepository: (repositoryId: string) => Promise<void>;
  onRemoveRepository: (repositoryId: string) => Promise<void>;
}

const BUTTON =
  'px-3 py-1 rounded border border-line text-2xs font-medium text-ink hover:bg-sunken cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50';
const LINK = 'text-2xs font-medium text-ink-2 hover:text-ink cursor-pointer disabled:opacity-50';

const Row: React.FC<{ title: string; note?: string; problem?: string; children: React.ReactNode }> = ({
  title, note, problem, children,
}) => (
  <div className="rounded-md bg-sunken px-3 py-2">
    <p className="text-xs font-medium text-ink break-all">{title}</p>
    {(problem ?? note) && <p className={`text-2xs mt-0.5 ${problem ? 'text-danger' : 'text-muted'}`}>{problem ?? note}</p>}
    <div className="flex gap-4 mt-1.5">{children}</div>
  </div>
);

export const ConnectorCard: React.FC<
  { connector: ConnectorItem; repositories: RepositorySource[]; scanning: boolean } & ConnectorActions
> = ({ connector: c, repositories, scanning, onConnect, onCheck, onRemove, onToggle, onScanRepository, onRemoveRepository }) => {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<'connect' | 'check' | 'other' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const connected = c.status === 'connected';
  const isCode = c.kind === 'code';

  const run = async (what: 'connect' | 'check' | 'other', action: () => Promise<string | undefined>) => {
    setBusy(what);
    setProblem(null);
    const error = await action();
    setBusy(null);
    setProblem(error ?? null);
    return !error;
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim() && !busy && (await run('connect', () => onConnect(c.id, name.trim())))) setName('');
  };

  const result = [
    c.dataSources,
    c.kind === 'service' && `${c.issues ?? 0} ${c.issues === 1 ? 'issue' : 'issues'}`,
    c.checkedAt && `${c.kind === 'service' ? 'checked' : 'sent'} ${ago(c.checkedAt)}`,
  ].filter(Boolean).join(', ');

  return (
    <div className="bg-surface border border-line rounded-lg p-5 flex flex-col justify-between gap-4">
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-semibold text-ink">{c.name}</h2>
            <p className="text-2xs text-muted">{c.category}</p>
          </div>
          <span className={`text-2xs font-medium whitespace-nowrap ${c.problem ? 'text-danger' : c.monitoring ? 'text-accent' : 'text-muted'}`}>
            {!connected ? 'Available' : c.problem ? 'Needs attention' : c.monitoring ? 'Active' : 'Paused'}
          </span>
        </div>
        <p className="text-xs text-ink-2 leading-relaxed">{c.description}</p>
        <p className="text-2xs font-mono text-muted pt-1">Access: {c.permissions.join(', ')}</p>
      </div>

      <div className="space-y-3">
        {repositories.map((r) => (
          <Row
            key={r.id}
            title={r.source!.path}
            note={`${r.fileCount} files, ${r.branch}, checked ${ago(r.source!.checkedAt)}`}
            problem={r.source!.problem}
          >
            <button type="button" className={LINK} disabled={scanning} onClick={() => void onScanRepository(r.id)}>
              {scanning ? 'Scanning…' : 'Scan now'}
            </button>
            <button type="button" className={LINK} disabled={scanning} onClick={() => void onRemoveRepository(r.id)}>Remove</button>
          </Row>
        ))}
        {c.targets.map((t) => (
          <Row key={t} title={t}>
            <button type="button" className={LINK} disabled={busy !== null} onClick={() => void run('other', () => onRemove(c.id, t))}>Remove</button>
          </Row>
        ))}

        {connected && !isCode && (
          <p className={`text-2xs ${c.problem ? 'text-danger' : 'text-muted'}`}>{c.problem ?? result}</p>
        )}
        {connected && Boolean(c.skipped?.length) && (
          <p className="text-2xs text-warn">Not checked: {c.skipped!.join(', ')}.</p>
        )}

        {c.missing.length > 0 && !connected && (
          <div className="text-2xs text-ink-2 leading-relaxed">
            <p>To connect, add to your .env file:</p>
            {c.missing.map((m) => <p key={m} className="font-mono text-ink break-all">{m}=</p>)}
          </div>
        )}

        {c.target && (
          <form onSubmit={add} className="flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={busy !== null}
              placeholder={c.target}
              aria-label={`${c.name}: ${c.target} to add`}
              className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-md bg-surface border border-line text-ink placeholder:text-muted"
            />
            <button
              type="submit"
              disabled={busy !== null || !name.trim()}
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-ink text-canvas cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {busy === 'connect' ? 'Checking…' : 'Add'}
            </button>
          </form>
        )}
        {problem && <p role="alert" className="text-2xs text-danger">{problem}</p>}

        {(connected || !c.target) && (
          <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-line">
            {!connected ? (
              <button type="button" className={BUTTON} disabled={busy !== null} onClick={() => void run('connect', () => onConnect(c.id, ''))}>
                {busy === 'connect' ? 'Connecting…' : c.kind === 'alerts' ? 'Connect and send a test' : 'Connect'}
              </button>
            ) : (
              <>
                {!isCode && (
                  <button type="button" className={BUTTON} disabled={busy !== null} onClick={() => void run('check', () => onCheck(c.id))}>
                    {c.kind === 'alerts' ? (busy === 'check' ? 'Sending…' : 'Send a test') : busy === 'check' ? 'Checking…' : 'Check now'}
                  </button>
                )}
                <button type="button" className={BUTTON} disabled={busy !== null} onClick={() => void run('other', () => onToggle(c.id))}>
                  {c.monitoring ? 'Pause' : 'Resume'}
                </button>
                {!isCode && !c.target && (
                  <button type="button" className={BUTTON} disabled={busy !== null} onClick={() => void run('other', () => onRemove(c.id, ''))}>
                    Disconnect
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
