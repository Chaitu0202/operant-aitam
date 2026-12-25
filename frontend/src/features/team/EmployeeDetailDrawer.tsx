import { toolLabel } from '../../lib/toolLabel';
import React, { useState } from 'react';
import { X, Crosshair, Phone, Send, ShieldCheck, ArrowUpRight } from 'lucide-react';
import type { AIEmployee, SecurityFinding } from '../../types/netra';

interface EmployeeDetailDrawerProps {
  employee: AIEmployee | null;
  allEmployees: AIEmployee[];
  findings: SecurityFinding[];
  onClose: () => void;
  onFocusInOffice: (employeeId: string) => void;
  onAssignTask: (employeeId: string, task: string) => Promise<void>;
  onOpenCommand: (prompt: string) => void;
  onCallEmployee?: (employeeId: string) => void;
}

const STATUS_META: Record<AIEmployee['status'], { label: string; colorClass: string }> = {
  working: { label: 'Working', colorClass: 'text-accent' },
  collaborating: { label: 'Collaborating', colorClass: 'text-accent' },
  online: { label: 'Online', colorClass: 'text-accent' },
  idle: { label: 'Standby', colorClass: 'text-ink-2' },
  awaiting_approval: { label: 'Awaiting Approval', colorClass: 'text-warn' },
};

export const EmployeeDetailDrawer: React.FC<EmployeeDetailDrawerProps> = ({
  employee,
  allEmployees,
  findings,
  onClose,
  onFocusInOffice,
  onAssignTask,
  onOpenCommand,
  onCallEmployee,
}) => {
  const [taskInput, setTaskInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!employee) return null;

  const manager = allEmployees.find((e) => e.id === employee.reportingTo);
  const ownedFindings = findings.filter((f) => f.assignedEmployeeId === employee.id);
  const statusInfo = STATUS_META[employee.status];

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskInput.trim()) return;
    setSubmitting(true);
    try {
      await onAssignTask(employee.id, taskInput.trim());
      setTaskInput('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <aside className="fixed inset-y-0 right-0 z-40 w-full max-w-[420px] bg-surface border-l border-line shadow-2xl flex flex-col">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-line">
        <div className="flex items-start gap-3.5 min-w-0">
          {/* Architectural portrait monogram swatch keyed to employee wardrobe */}
          <div
            className="w-12 h-12 rounded-lg shrink-0 flex items-center justify-center font-display font-semibold text-sm text-canvas"
            style={{ backgroundColor: employee.appearance.jacketColor }}
          >
            {employee.name.trim().split(/\s+/).length > 1
              ? employee.name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
              : employee.name.trim().slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h2 className="font-display font-semibold text-[17px] text-ink truncate">
              {employee.name}
            </h2>
            <p className="text-xs text-ink-2 mt-0.5">
              {employee.designation} · {employee.id}
            </p>
            <p className="text-xs mt-1.5 text-ink-2">
              <span className={`font-medium ${statusInfo.colorClass}`}>{statusInfo.label}</span>
              <span className="mx-1.5">·</span>
              <span>{employee.seatLabel}</span>
              <span className="mx-1.5">·</span>
              <span>{employee.lastActiveAt}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-md text-ink-2 hover:text-ink hover:bg-sunken transition-colors cursor-pointer"
          aria-label="Close profile"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
        {/* Quick actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onFocusInOffice(employee.id)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-ink text-canvas hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>3D Office</span>
          </button>
          {onCallEmployee && (
            <button
              type="button"
              onClick={() => onCallEmployee(employee.id)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-accent/45 bg-accent/10 text-accent hover:bg-accent/18 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenCommand(`Ask ${employee.name} (${employee.designation}) for a status briefing on their current task and findings.`)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-line text-ink hover:bg-sunken transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Briefing</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Performance metrics strip */}
        <div className="grid grid-cols-3 gap-4 py-4 border-y border-line">
          <div>
            <p className="text-2xs text-ink-2">Completed</p>
            <p className="font-display text-lg font-semibold tabular-nums text-ink mt-0.5">
              {employee.completedTasks}
            </p>
          </div>
          <div>
            <p className="text-2xs text-ink-2">Precision</p>
            <p className="font-display text-lg font-semibold tabular-nums text-ink mt-0.5">
              {employee.precisionRate}%
            </p>
          </div>
          <div>
            <p className="text-2xs text-ink-2">Avg Response</p>
            <p className="font-display text-lg font-semibold tabular-nums text-ink mt-0.5">
              {employee.avgResponseSec}s
            </p>
          </div>
        </div>

        {/* Current assignment */}
        <div>
          <h3 className="text-xs font-semibold text-ink mb-1.5">Current Assignment</h3>
          <p className="text-sm text-ink font-medium">{employee.currentTask}</p>
          <p role="status" className="text-sm text-ink-2 mt-1 leading-relaxed whitespace-pre-line">
            {submitting ? `${employee.name} is working on your task…` : employee.currentActivity}
          </p>
        </div>

        {/* Profile */}
        <div>
          <h3 className="text-xs font-semibold text-ink mb-1.5">Role Profile</h3>
          <p className="text-xs text-ink-2 leading-relaxed">{employee.profile}</p>
          <p className="text-xs text-ink-2 mt-2">
            Department: <span className="text-ink font-medium">{employee.department}</span>
            {' · '}
            Reports to:{' '}
            <span className="text-ink font-medium">
              {manager ? `${manager.name} (${manager.id})` : employee.reportingTo}
            </span>
          </p>
        </div>

        {/* Responsibilities */}
        <div>
          <h3 className="text-xs font-semibold text-ink mb-2">Responsibilities</h3>
          <ul className="space-y-1.5">
            {employee.responsibilities.map((item) => (
              <li key={item} className="text-xs text-ink-2 flex gap-2 leading-relaxed">
                <span className="text-accent shrink-0">–</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Skills & tools */}
        <div className="space-y-3">
          <div>
            <h3 className="text-xs font-semibold text-ink mb-1">Skills</h3>
            <p className="text-xs text-ink-2 leading-relaxed">
              {employee.skills.join(' · ')}
            </p>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-ink mb-1">Connected Tools</h3>
            <p className="text-xs text-ink-2 leading-relaxed font-mono">
              {employee.tools.map(toolLabel).join(' · ')}
            </p>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-ink mb-1 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-accent" />
              <span>Scoped Permissions</span>
            </h3>
            <p className="text-xs font-mono text-ink-2">
              {employee.permissions.join(' · ')}
            </p>
          </div>
        </div>

        {/* Findings owned */}
        <div>
          <h3 className="text-xs font-semibold text-ink mb-2">
            Recent Findings ({ownedFindings.length})
          </h3>
          {ownedFindings.length === 0 ? (
            <p className="text-xs text-muted">No direct findings assigned; supports coordination or remediation.</p>
          ) : (
            <div className="divide-y divide-line">
              {ownedFindings.slice(0, 4).map((f) => (
                <div key={f.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-ink truncate">{f.title}</span>
                    <span className="text-2xs font-mono uppercase shrink-0 text-ink-2">
                      {f.severity}
                    </span>
                  </div>
                  <p className="text-2xs font-mono text-muted mt-0.5 truncate">
                    {f.filePath}{f.lineNumber > 0 ? `:${f.lineNumber}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Assign Direct Task */}
      <form
        onSubmit={handleAssign}
        className="px-6 py-4 border-t border-line bg-sunken"
      >
        <label className="block text-2xs font-medium text-ink-2 mb-1.5">
          Assign direct task to {employee.name.split(' ')[0]}
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={taskInput}
            onChange={(e) => setTaskInput(e.target.value)}
            placeholder="e.g. Re-verify billing IAM policy..."
            className="flex-1 px-3 py-2 text-xs rounded-md bg-surface border border-line text-ink placeholder-muted focus:outline-none focus:ring-1 focus:ring-accent"
          />
          <button
            type="submit"
            disabled={submitting || !taskInput.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-ink text-canvas disabled:opacity-45 cursor-pointer whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? 'Working…' : 'Assign'}</span>
          </button>
        </div>
      </form>
    </aside>
  );
};
