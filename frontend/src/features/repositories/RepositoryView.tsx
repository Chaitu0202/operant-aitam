import React, { useRef, useState } from 'react';
import { FileCode2, GitCommit, Play, Upload } from 'lucide-react';
import type { RepositorySource, SecurityFinding } from '../../types/netra';

interface RepositoryViewProps {
  repositories: RepositorySource[];
  findings: SecurityFinding[];
  onRunScan: (repositoryId?: string, uploadedFiles?: { path: string; language: string; content: string }[], customName?: string) => Promise<void>;
  scanning: boolean;
}

export const RepositoryView: React.FC<RepositoryViewProps> = ({
  repositories,
  findings,
  onRunScan,
  scanning,
}) => {
  const [selectedRepoId, setSelectedRepoId] = useState(repositories[0]?.id ?? '');
  const [tab, setTab] = useState<'files' | 'commits' | 'findings'>('files');
  const [selectedFilePath, setSelectedFilePath] = useState<string>(repositories[0]?.files[0]?.path ?? '');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const repo = repositories.find((r) => r.id === selectedRepoId) ?? repositories[0];
  const selectedFile = repo?.files.find((f) => f.path === selectedFilePath) ?? repo?.files[0];
  const repoFindings = findings.filter((f) => f.repository === repo?.name);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const uploaded: { path: string; language: string; content: string }[] = [];
    for (const file of Array.from(fileList)) {
      const content = await file.text();
      uploaded.push({
        path: file.name,
        language: file.name.split('.').pop() || 'text',
        content,
      });
    }
    await onRunScan(undefined, uploaded, `upload-${uploaded[0]?.path.replace(/[^a-zA-Z0-9-]/g, '-').slice(0, 24)}`);
    setTab('findings');
    e.target.value = '';
  };

  if (!repo) return null;

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1 className="page-title">
            Repositories
          </h1>
          <p className="text-xs text-ink-2 mt-1">
            Files, commits and issues in the connected code.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".ts,.tsx,.js,.jsx,.py,.env,.yaml,.yml,.json,.csv,.md,.sh,.txt,Dockerfile"
            onChange={handleUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={scanning}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-line bg-surface text-ink hover:bg-sunken cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload files</span>
          </button>
          <button
            type="button"
            onClick={() => onRunScan(repo.id)}
            disabled={scanning}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-ink text-canvas hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{scanning ? 'Scanning…' : 'Scan again'}</span>
          </button>
        </div>
      </div>

      {/* Repo switcher & segmented tab bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <select
            value={repo.id}
            onChange={(e) => {
              setSelectedRepoId(e.target.value);
              const next = repositories.find((r) => r.id === e.target.value);
              if (next?.files[0]) setSelectedFilePath(next.files[0].path);
            }}
            className="px-3 py-1.5 text-xs font-medium font-mono rounded-md bg-surface border border-line text-ink"
          >
            {repositories.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.branch})
              </option>
            ))}
          </select>
          <span className="text-xs text-ink-2 hidden md:inline">
            {repo.provider} · {repo.fileCount} files · {repo.commitCount} commits
          </span>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-md bg-sunken border border-line self-start max-w-full overflow-x-auto">
          {(
            [
              { id: 'files', label: 'Files' },
              { id: 'commits', label: `Commits (${repo.commits.length})` },
              { id: 'findings', label: `Issues (${repoFindings.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'bg-surface text-ink'
                  : 'text-ink-2'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'files' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-surface border border-line rounded-lg divide-y divide-line overflow-hidden">
            {repo.files.map((file) => {
              const count = repoFindings.filter((f) => f.filePath === file.path && f.verificationStatus !== 'false_positive').length;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedFilePath(file.path)}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    selectedFile?.path === file.path
                      ? 'bg-sunken'
                      : 'hover:bg-sunken'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCode2 className="w-3.5 h-3.5 text-muted shrink-0" />
                    <span className="text-xs font-mono truncate text-ink">
                      {file.path}
                    </span>
                  </div>
                  {count > 0 && (
                    <span className="text-2xs font-mono tabular-nums text-danger shrink-0">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 dark bg-[#141318] text-[#E6E3EB] border border-line rounded-lg overflow-hidden">
            <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between gap-4">
              <span className="text-xs font-mono text-[#CFCAD8]">{selectedFile?.path}</span>
              <span className="text-2xs font-mono text-muted">
                {selectedFile?.lines} lines · keys hidden
              </span>
            </div>
            <div className="p-5 overflow-x-auto text-xs font-mono leading-relaxed">
              {(selectedFile?.content ?? '').split(/\r?\n/).map((line, i) => {
                // Always mask sensitive-looking literals inside preview viewer too
                const sanitized = line
                  .replace(/(AKIA[0-9A-Z]{4})[0-9A-Z]{8}([0-9A-Z]{4})/g, '$1••••••••$2')
                  .replace(/(sk_(?:live|test)_[A-Za-z0-9_]{4})[A-Za-z0-9_]+([A-Za-z0-9_]{4})/g, '$1••••••••$2')
                  .replace(/(ghp_[A-Za-z0-9]{4})[A-Za-z0-9]+([A-Za-z0-9]{4})/g, '$1••••••••$2')
                  .replace(/(postgres(?:ql)?:\/\/[^:]+:)[^@]+(@)/g, '$1••••••••$2')
                  .replace(/(jwtSigningSecret:\s*')[^']+(')/g, '$1••••••••$2');
                return (
                  <div key={i} className="flex gap-4 hover:bg-white/5 px-2 -mx-2 rounded">
                    <span className="w-7 text-right text-ink-2 select-none shrink-0 tabular-nums">{i + 1}</span>
                    <span className="whitespace-pre">{sanitized || ' '}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'commits' && (
        <div className="bg-surface border border-line rounded-lg divide-y divide-line">
          {repo.commits.length === 0 ? (
            <p className="p-6 text-xs text-ink-2">No commit history attached to this upload.</p>
          ) : (
            repo.commits.map((c) => (
              <div key={c.hash} className="px-6 py-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <GitCommit className="w-4 h-4 text-accent" />
                    <span className="text-xs font-mono font-medium text-ink">{c.hash}</span>
                    <span className="text-xs font-medium text-ink">{c.message}</span>
                  </div>
                  <span className="text-2xs font-mono text-muted">{c.date}</span>
                </div>
                <p className="text-xs text-ink-2 pl-6">
                  {c.author} · {c.filesChanged.join(', ')}
                </p>
                {c.removedSecretSummary && (
                  <p className="text-xs text-danger pl-6 pt-1 font-mono">
                    Forensic alert: {c.removedSecretSummary}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'findings' && (
        <div className="bg-surface border border-line rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line text-2xs font-medium text-ink-2">
                  <th className="px-6 py-3">File & Line</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Finding & Method</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-6 py-3 text-right">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {repoFindings.map((f) => (
                  <tr key={f.id} className="hover:bg-sunken">
                    <td className="px-6 py-3 text-2xs font-mono text-ink whitespace-nowrap">
                      {f.filePath}{f.lineNumber > 0 ? `:${f.lineNumber}` : ''}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-2 capitalize whitespace-nowrap">
                      {f.category.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium text-ink">{f.title}</p>
                      <p className="text-2xs text-muted mt-0.5">{f.detectionMethod}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium capitalize">
                      <span
                        className={
                          f.severity === 'critical'
                            ? 'text-danger'
                            : f.severity === 'high' || f.severity === 'medium'
                            ? 'text-warn'
                            : 'text-accent'
                        }
                      >
                        {f.severity}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-2 whitespace-nowrap">
                      {f.verificationStatus === 'false_positive'
                        ? 'Filtered placeholder'
                        : f.verificationStatus === 'verified_true_positive'
                        ? 'Verified'
                        : 'Needs review'}
                    </td>
                    <td className="px-6 py-3 text-right text-xs font-mono tabular-nums text-ink">
                      {f.confidence}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
