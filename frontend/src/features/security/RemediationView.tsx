import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { WorkspaceState } from '../../types/netra';

export const RemediationView: React.FC<{
  state: WorkspaceState;
  onDecide: (id: string, decision: 'approved' | 'rejected') => Promise<void>;
}> = ({ state, onDecide }) => {
  const [busyId, setBusyId] = useState<string | null>(null);

  // NETRA only reads connected repositories, so a person makes the change there.
  const inYourCode = (findingId: string) => {
    const name = state.findings.find((f) => f.id === findingId)?.repository;
    return state.repositories.some((r) => r.name === name && r.source);
  };

  const handle = async (id: string, decision: 'approved' | 'rejected') => {
    setBusyId(id);
    try {
      await onDecide(id, decision);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="border-b border-line pb-5">
        <h1 className="page-title">
          Fixes
        </h1>
        <p className="text-xs text-ink-2 mt-1">
          Drafted by Shodhan. Nothing is marked as applied until you approve it.
        </p>
      </div>

      <div className="space-y-5">
        {state.remediations.map((rem) => (
          <div key={rem.id} className="bg-surface border border-line rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-line flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-muted">
                  {rem.id} · {rem.filePath} · <span className="capitalize">{rem.severity}</span>
                </p>
                <h2 className="font-display text-base font-semibold text-ink mt-1">
                  {rem.title}
                </h2>
                <p className="text-xs text-ink-2 mt-1">{rem.rationale}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {rem.status === 'pending_approval' ? (
                  <>
                    <button
                      type="button"
                      disabled={busyId === rem.id}
                      onClick={() => handle(rem.id, 'rejected')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-line text-ink-2 hover:bg-sunken cursor-pointer disabled:opacity-50"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === rem.id}
                      onClick={() => handle(rem.id, 'approved')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium bg-ink text-canvas hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                  </>
                ) : (
                  <span
                    className={`text-xs font-medium ${
                      rem.status === 'applied'
                        ? 'text-accent'
                        : 'text-danger'
                    }`}
                  >
                    {rem.status !== 'applied' ? 'Rejected' : inYourCode(rem.findingId) ? 'Approved. Now change it in your code' : 'Approved'}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-line dark bg-[#141318] text-xs font-mono">
              <div className="p-4 overflow-x-auto">
                <p className="text-2xs uppercase tracking-wider text-danger mb-2">Before</p>
                <pre className="text-[#E6D5D4] whitespace-pre-wrap break-all">{rem.diffBefore}</pre>
              </div>
              <div className="p-4 overflow-x-auto">
                <p className="text-2xs uppercase tracking-wider text-accent mb-2">After</p>
                <pre className="text-[#DCE8C8] whitespace-pre-wrap break-all">{rem.diffAfter}</pre>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
