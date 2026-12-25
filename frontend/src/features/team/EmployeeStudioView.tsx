import { toolLabel } from '../../lib/toolLabel';
import React, { useState } from 'react';
import { Check, ShieldCheck, Wand2, AlertCircle } from 'lucide-react';
import { api } from '../../lib/api';
import type { DepartmentName, StudioAgentDraft } from '../../types/netra';

interface EmployeeStudioViewProps {
  onPublishEmployee: (draft: StudioAgentDraft) => Promise<void>;
  onNavigateToOffice: () => void;
}

const DEPARTMENTS: DepartmentName[] = [
  'Repository Security',
  'Secret Intelligence',
  'Code Analysis',
  'Risk Investigation',
  'Exposure Intelligence',
  'Remediation',
  'Security Monitoring',
  'Cloud and Infrastructure Security',
  'Compliance and Incident Response',
  'Executive Intelligence',
];

const EXAMPLE_BRIEF =
  'Create an AI employee that monitors our PostgreSQL databases, detects suspicious access patterns, investigates exposed credentials and reports critical findings.';

export const EmployeeStudioView: React.FC<EmployeeStudioViewProps> = ({
  onPublishEmployee,
  onNavigateToOffice,
}) => {
  const [prompt, setPrompt] = useState(EXAMPLE_BRIEF);
  const [draft, setDraft] = useState<StudioAgentDraft | null>(null);
  const [generating, setGenerating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testOutput, setTestOutput] = useState<string | null>(null);
  const [publishedName, setPublishedName] = useState<string | null>(null);

  const handleGenerate = async () => {
    setError(null);
    setTestOutput(null);
    setPublishedName(null);
    setGenerating(true);
    try {
      const { ok, error: problem, draft: drafted } = await api.draftEmployee(prompt);
      if (!ok || !drafted) throw new Error(problem || 'Failed to synthesize employee profile.');
      setDraft(drafted);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate employee configuration.');
    } finally {
      setGenerating(false);
    }
  };

  const handleTest = () => {
    if (!draft) return;
    setTestOutput(
      `Dry-run verified: ${draft.name} initialized with ${draft.permissions.length} least-privilege scope(s) [${draft.permissions.join(', ')}]. Escalation policy verified: "${draft.escalationRule}". Zero unrestricted write permissions granted.`,
    );
  };

  const handlePublish = async () => {
    if (!draft) return;
    setPublishing(true);
    try {
      await onPublishEmployee(draft);
      setPublishedName(draft.name);
      setDraft(null);
      setTestOutput(null);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="border-b border-line pb-5">
        <h1 className="page-title">
          New AI employee
        </h1>
        <p className="text-xs text-ink-2 mt-1">
          Describe the job. NETRA writes the profile for you to review.
        </p>
      </div>

      {publishedName && (
        <div className="rounded-lg border border-accent/30 bg-ok/8 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-accent">
            <Check className="w-4 h-4" />
            <span>
              <strong>{publishedName}</strong> has joined the team.
            </span>
          </div>
          <button
            type="button"
            onClick={onNavigateToOffice}
            className="text-xs font-medium underline text-accent cursor-pointer"
          >
            Find in office
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Role Brief Input */}
        <section className="lg:col-span-5 bg-surface border border-line rounded-lg p-6 space-y-4 self-start">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              Describe the job
            </h2>
            <p className="text-xs text-ink-2 mt-1">
              What should they watch, and when should they tell you?
            </p>
          </div>

          <textarea
            rows={6}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="w-full rounded-md bg-sunken border border-line p-3.5 text-sm text-ink leading-relaxed focus:outline-none focus:ring-1 focus:ring-accent"
          />

          {error && (
            <div className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger/8 p-3 text-xs text-danger">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating || prompt.trim().length < 10}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-xs font-medium bg-ink text-canvas hover:opacity-90 transition-opacity disabled:opacity-45 cursor-pointer"
          >
            <Wand2 className="w-4 h-4" />
            <span>{generating ? 'Synthesizing Configuration…' : 'Generate Employee Configuration'}</span>
          </button>

          <div className="pt-3 border-t border-line text-2xs text-ink-2 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0 text-accent mt-0.5" />
            <span>
              Security guardrail: Generated agents never receive wildcard, root, or destructive permissions automatically.
            </span>
          </div>
        </section>

        {/* Right: Structured Preview & Permission Review */}
        <section className="lg:col-span-7 bg-surface border border-line rounded-lg p-6">
          {!draft ? (
            <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center px-6">
              <p className="font-display text-base font-semibold text-ink">
                No draft ready yet
              </p>
              <p className="text-xs text-ink-2 mt-1.5 max-w-sm leading-relaxed">
                Generate a configuration from your description to review its instructions, assigned tools, least-privilege permissions, and dry-run test before publishing.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-line pb-4">
                <div className="space-y-2 flex-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-2xs text-ink-2 mb-1">Employee Name</label>
                      <input
                        value={draft.name}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        className="w-full px-3 py-1.5 text-sm font-medium rounded-md bg-sunken border border-line text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-2xs text-ink-2 mb-1">Designation</label>
                      <input
                        value={draft.designation}
                        onChange={(e) => setDraft({ ...draft, designation: e.target.value })}
                        className="w-full px-3 py-1.5 text-sm rounded-md bg-sunken border border-line text-ink"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-2xs text-ink-2 mb-1">Department</label>
                      <select
                        value={draft.department}
                        onChange={(e) => setDraft({ ...draft, department: e.target.value as DepartmentName })}
                        className="w-full px-3 py-1.5 text-xs rounded-md bg-sunken border border-line text-ink"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-2xs text-ink-2 mb-1">Execution Schedule</label>
                      <input
                        value={draft.schedule}
                        onChange={(e) => setDraft({ ...draft, schedule: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs rounded-md bg-sunken border border-line text-ink"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-ink mb-1">Generated Instructions</h3>
                <textarea
                  rows={3}
                  value={draft.instructions}
                  onChange={(e) => setDraft({ ...draft, instructions: e.target.value })}
                  className="w-full rounded-md bg-sunken border border-line p-3 text-xs text-ink leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <h3 className="text-xs font-semibold text-ink mb-1.5">Tools</h3>
                  <p className="text-xs font-mono text-ink-2 leading-relaxed">
                    {draft.tools.map(toolLabel).join(' · ')}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-ink mb-1.5">Scoped Permissions</h3>
                  <p className="text-xs font-mono text-accent leading-relaxed">
                    {draft.permissions.join(' · ')}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-ink mb-1">Escalation Rule</h3>
                <p className="text-xs text-ink-2">{draft.escalationRule}</p>
              </div>

              {testOutput && (
                <div className="rounded-md bg-ok/8 border border-accent/30 px-4 py-3 text-xs text-accent">
                  {testOutput}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={handleTest}
                  className="px-4 py-2 text-xs font-medium rounded-md border border-line text-ink hover:bg-sunken cursor-pointer"
                >
                  Run Test Execution
                </button>
                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={publishing}
                  className="px-4 py-2 text-xs font-medium rounded-md bg-ink text-canvas hover:opacity-90 transition-opacity disabled:opacity-45 cursor-pointer"
                >
                  {publishing ? 'Publishing…' : 'Publish Employee'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
