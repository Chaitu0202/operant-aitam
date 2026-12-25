import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Crosshair,
  LayoutGrid,
  List,
  Phone,
  Plus,
  Search,
} from 'lucide-react';
import type {
  AIEmployee,
  AuditLogEntry,
  NavigationSection,
  SecurityFinding,
  SecurityInvestigation,
} from '../../types/netra';
import { WorkforceSpaceCanvas } from './WorkforceSpaceCanvas';

interface WorkforceViewProps {
  employees: AIEmployee[];
  findings: SecurityFinding[];
  auditLogs: AuditLogEntry[];
  investigations: SecurityInvestigation[];
  onSelectEmployee: (employeeId: string) => void;
  onLocateInOffice: (employeeId: string) => void;
  onNavigate: (section: NavigationSection) => void;
  onOpenVoiceCall: (employeeId?: string | null) => void;
}

const STATUS_LABEL: Record<AIEmployee['status'], { label: string; cls: string }> = {
  working: { label: 'Working', cls: 'text-accent' },
  collaborating: { label: 'Collaborating', cls: 'text-info' },
  online: { label: 'Online', cls: 'text-accent' },
  idle: { label: 'Standby', cls: 'text-muted' },
  awaiting_approval: { label: 'Awaiting Approval', cls: 'text-warn' },
};

export const WorkforceView: React.FC<WorkforceViewProps> = ({
  employees,
  findings,
  auditLogs,
  investigations,
  onSelectEmployee,
  onLocateInOffice,
  onNavigate,
  onOpenVoiceCall,
}) => {
  const [groupFilter, setGroupFilter] = useState<'all' | 'core' | 'enterprise' | 'custom'>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [layout, setLayout] = useState<'grid' | 'table'>('grid');

  const departments = useMemo(
    () => Array.from(new Set(employees.map((e) => e.department))).sort(),
    [employees],
  );

  const openFindingsByEmp = useMemo(() => {
    const map = new Map<string, { critical: number; moderate: number }>();
    findings.forEach((f) => {
      if (f.status === 'resolved' || f.status === 'dismissed' || f.verificationStatus === 'false_positive') return;
      const cur = map.get(f.assignedEmployeeId) ?? { critical: 0, moderate: 0 };
      if (f.severity === 'critical') cur.critical += 1;
      else if (f.severity === 'high' || f.severity === 'medium') cur.moderate += 1;
      map.set(f.assignedEmployeeId, cur);
    });
    return map;
  }, [findings]);

  const filtered = useMemo(() => {
    return employees.filter((e) => {
      if (groupFilter !== 'all' && e.group !== groupFilter) return false;
      if (deptFilter !== 'all' && e.department !== deptFilter) return false;
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.designation.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q)
      );
    });
  }, [employees, groupFilter, deptFilter, statusFilter, search]);

  const coreCount = employees.filter((e) => e.group === 'core').length;
  const enterpriseCount = employees.filter((e) => e.group === 'enterprise').length;
  const customCount = employees.filter((e) => e.group === 'custom').length;
  const activeInvCount = investigations.filter((i) => i.status !== 'completed').length;

  const criticalOpenCount = findings.filter(
    (f) => f.severity === 'critical' && f.status !== 'resolved' && f.status !== 'dismissed' && f.verificationStatus !== 'false_positive',
  ).length;
  const moderateOpenCount = findings.filter(
    (f) => (f.severity === 'high' || f.severity === 'medium') && f.status !== 'resolved' && f.status !== 'dismissed' && f.verificationStatus !== 'false_positive',
  ).length;

  const activityFeed = useMemo(() => {
    const items: { id: string; actor: string; employeeId?: string; text: string; time: string; tone: 'emerald' | 'amber' | 'crimson' | 'neutral' }[] = [];
    const latestInv = investigations[0];
    if (latestInv) {
      latestInv.steps.slice(0, 6).forEach((st) => {
        const emp = employees.find((e) => e.id === st.employeeId);
        const empRisk = openFindingsByEmp.get(st.employeeId);
        const tone = empRisk?.critical
          ? 'crimson'
          : st.status === 'awaiting_approval' || empRisk?.moderate
            ? 'amber'
            : 'emerald';
        items.push({
          id: `inv-${st.id}`,
          actor: emp?.name ?? st.employeeId,
          employeeId: st.employeeId,
          text: st.outputSummary || st.action,
          time: st.durationLabel,
          tone,
        });
      });
    }
    auditLogs.slice(0, 4).forEach((log) => {
      const matched = employees.find((e) => log.actor.includes(e.name) || log.actor.includes(e.id));
      items.push({
        id: `aud-${log.id}`,
        actor: matched?.name ?? log.actor,
        employeeId: matched?.id,
        text: `${log.action}: ${log.target}`,
        time: log.timestamp.slice(11, 16),
        tone: log.outcome === 'escalated' ? 'amber' : log.outcome === 'rejected' ? 'crimson' : 'neutral',
      });
    });
    return items.slice(0, 8);
  }, [investigations, auditLogs, employees, openFindingsByEmp]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="page-title">
            Team
          </h1>
          <p className="text-xs text-ink-2 mt-1">
            {employees.length} AI security specialists in {departments.length} departments.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button type="button" onClick={() => onOpenVoiceCall(null)} className="btn btn-quiet">
            <Phone className="size-4" />
            Voice call
          </button>
          <button type="button" onClick={() => onNavigate('studio')} className="btn btn-primary">
            <Plus className="size-4" />
            Add employee
          </button>
        </div>
      </div>

      {/* Inline Workforce & Semantic Risk Strip */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3 border-y border-line text-xs">
        <div className="flex items-center gap-2">
          <span className="font-mono font-semibold tabular-nums text-ink">
            {employees.length}
          </span>
          <span className="text-ink-2">Employees</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-ok" />
          <span className="font-mono font-semibold tabular-nums text-ink">
            {coreCount}
          </span>
          <span className="text-ink-2">Core</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-info" />
          <span className="font-mono font-semibold tabular-nums text-ink">
            {enterpriseCount}
          </span>
          <span className="text-ink-2">Enterprise</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-danger" />
          <span className="font-mono font-semibold tabular-nums text-danger">
            {criticalOpenCount}
          </span>
          <span className="text-ink-2">Critical issues</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-warn" />
          <span className="font-mono font-semibold tabular-nums text-warn">
            {moderateOpenCount}
          </span>
          <span className="text-ink-2">Other issues</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono font-semibold tabular-nums text-ink">
            {activeInvCount}
          </span>
          <span className="text-ink-2">Open investigations</span>
        </div>
      </div>

      {/* Directory Filters Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2">
        <div className="inline-flex items-center gap-1 p-1 rounded-md bg-sunken border border-line self-start">
          {(
            [
              { id: 'all', label: `All (${employees.length})` },
              { id: 'core', label: `Core (${coreCount})` },
              { id: 'enterprise', label: `Enterprise (${enterpriseCount})` },
              { id: 'custom', label: `Custom (${customCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setGroupFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                groupFilter === tab.id
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-none sm:w-56">
            <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, role, or ID…"
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-md bg-surface border border-line text-ink placeholder-muted focus:outline-none focus:border-accent"
            />
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="Filter by department"
            className="px-2.5 py-1.5 text-xs rounded-md bg-surface border border-line text-ink-2 focus:outline-none cursor-pointer"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="px-2.5 py-1.5 text-xs rounded-md bg-surface border border-line text-ink-2 focus:outline-none cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="working">Working</option>
            <option value="collaborating">Collaborating</option>
            <option value="online">Online</option>
            <option value="idle">Standby</option>
            <option value="awaiting_approval">Awaiting Approval</option>
          </select>

          <div className="inline-flex items-center p-1 rounded-md bg-sunken border border-line shrink-0">
            <button
              type="button"
              onClick={() => setLayout('grid')}
              aria-label="Grid view"
              className={`p-1 rounded transition-colors cursor-pointer ${
                layout === 'grid'
                  ? 'bg-surface text-ink'
                  : 'text-muted'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setLayout('table')}
              aria-label="List view"
              className={`p-1 rounded transition-colors cursor-pointer ${
                layout === 'table'
                  ? 'bg-surface text-ink'
                  : 'text-muted'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Compact Editorial Directory with Semantic Risk Indicators */}
      {layout === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-px bg-line border border-line rounded-lg overflow-hidden">
          {filtered.map((emp) => {
            const st = STATUS_LABEL[emp.status];
            const risk = openFindingsByEmp.get(emp.id);
            const hasCritical = Boolean(risk && risk.critical > 0);
            const hasModerate = Boolean(risk && risk.moderate > 0);
            const dotColor = hasCritical
              ? 'bg-danger'
              : hasModerate || emp.status === 'awaiting_approval'
                ? 'bg-warn'
                : emp.group === 'enterprise'
                  ? 'bg-info'
                  : 'bg-ok';

            return (
              <div
                key={emp.id}
                onClick={() => onSelectEmployee(emp.id)}
                className="group bg-surface hover:bg-sunken transition-colors px-5 py-4 flex flex-col justify-between min-h-[164px] cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-2xs tabular-nums text-muted">
                      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                      <span>{emp.id}</span>
                    </span>
                    <span
                      className={`text-2xs font-medium ${
                        hasCritical
                          ? 'text-danger'
                          : hasModerate
                            ? 'text-warn'
                            : st.cls
                      }`}
                    >
                      {hasCritical
                        ? `${risk!.critical} critical`
                        : hasModerate
                          ? `${risk!.moderate} open`
                          : st.label}
                    </span>
                  </div>

                  <h2 className="font-display text-[17px] font-semibold text-ink mt-3">
                    {emp.name}
                  </h2>
                  <p className="text-xs text-ink-2 mt-0.5">
                    {emp.designation}
                  </p>
                  <p className="text-2xs text-muted mt-0.5 truncate">
                    {emp.department}
                  </p>
                </div>

                <div className="mt-4 pt-2.5 border-t border-line flex items-center justify-between gap-2 text-2xs">
                  <span className="inline-flex items-center gap-1 font-medium text-ink-2 group-hover:text-ink">
                    <span>View profile</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onLocateInOffice(emp.id);
                    }}
                    className="inline-flex items-center gap-1 font-mono text-accent hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Crosshair className="w-3 h-3" />
                    <span>{emp.seatLabel}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-surface border border-line rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line text-2xs font-medium text-ink-2">
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Working on</th>
                  <th className="px-4 py-3 text-right">Completed</th>
                  <th className="px-4 py-3 text-right">Precision</th>
                  <th className="px-5 py-3 text-right">Desk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((emp) => {
                  const st = STATUS_LABEL[emp.status];
                  const risk = openFindingsByEmp.get(emp.id);
                  const hasCritical = Boolean(risk && risk.critical > 0);
                  const hasModerate = Boolean(risk && risk.moderate > 0);
                  const dotColor = hasCritical
                    ? 'bg-danger'
                    : hasModerate || emp.status === 'awaiting_approval'
                      ? 'bg-warn'
                      : emp.group === 'enterprise'
                        ? 'bg-info'
                        : 'bg-ok';

                  return (
                    <tr
                      key={emp.id}
                      onClick={() => onSelectEmployee(emp.id)}
                      className="hover:bg-sunken transition-colors cursor-pointer"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-ink truncate">
                              {emp.name}
                            </p>
                            <p className="text-2xs text-ink-2 truncate">
                              {emp.designation}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-2 whitespace-nowrap">
                        {emp.department}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            hasCritical
                              ? 'text-danger'
                              : hasModerate
                                ? 'text-warn'
                                : st.cls
                          }
                        >
                          {hasCritical
                            ? `${risk!.critical} critical`
                            : hasModerate
                              ? `${risk!.moderate} open`
                              : st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-2 max-w-[240px] truncate">
                        {emp.currentTask}
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-mono tabular-nums text-ink">
                        {emp.completedTasks}
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-mono tabular-nums text-ink">
                        {emp.precisionRate}%
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onLocateInOffice(emp.id);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-mono text-accent hover:underline whitespace-nowrap cursor-pointer"
                        >
                          <Crosshair className="w-3 h-3" />
                          <span>{emp.seatLabel}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Main Centerpiece: 3D Workforce & Risk Topology + Real Execution Feed */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-9 min-w-0">
          <WorkforceSpaceCanvas
            employees={employees}
            findings={findings}
            onSelectEmployee={onSelectEmployee}
          />
        </div>

        <aside className="xl:col-span-3 flex flex-col bg-surface border border-line rounded-lg overflow-hidden h-[360px] xl:h-[520px]">
          <div className="px-4 py-3.5 border-b border-line flex items-center justify-between gap-2 shrink-0">
            <div>
              <h2 className="font-display text-xs font-semibold tracking-[0.08em] uppercase text-ink">
                Recent activity
              </h2>
              <p className="text-2xs font-mono text-muted mt-0.5">
                Latest updates
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="text-2xs font-mono uppercase tracking-wider text-accent hover:underline cursor-pointer shrink-0"
            >
              See all
            </button>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-line">
            {activityFeed.map((item) => (
              <div
                key={item.id}
                onClick={() => item.employeeId && onSelectEmployee(item.employeeId)}
                className="px-4 py-3 hover:bg-sunken transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-2xs">
                  <span
                    className={`font-mono font-medium truncate ${
                      item.tone === 'crimson'
                        ? 'text-danger'
                        : item.tone === 'amber'
                          ? 'text-warn'
                          : item.tone === 'emerald'
                            ? 'text-accent'
                            : 'text-ink'
                    }`}
                  >
                    {item.actor}
                  </span>
                  <span className="font-mono text-2xs text-muted shrink-0">
                    {item.time}
                  </span>
                </div>
                <p className="text-2xs text-ink-2 mt-1 leading-snug line-clamp-2">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </aside>
      </section>
    </div>
  );
};
