import React from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { ArrowRight, ChevronRight } from 'lucide-react';
import type { NavigationSection, WorkspaceState } from '../../types/netra';
import { OfficeView } from '../office/OfficeView';

interface HomeViewProps {
  state: WorkspaceState;
  darkTheme: boolean;
  exploring: boolean;
  onExplore: () => void;
  onNavigate: (section: NavigationSection) => void;
  selectedEmployeeId: string | null;
  onSelectEmployee: (employeeId: string) => void;
  /** Progress of the current task. It takes the place of the greeting. */
  task: React.ReactNode;
  taskId: number | null;
  team?: string[];
  working: { id: string; active: boolean }[];
}

// Demo history leading up to the latest point, which is live.
const HISTORY = [[2, 5, 4], [1, 6, 6], [2, 4, 9], [1, 5, 11], [1, 3, 12], [2, 4, 14]].map(([critical, high, resolved], i) => {
  const day = new Date();
  day.setDate(day.getDate() - (6 - i) * 2);
  return { label: day.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), critical, high, resolved };
});

const DEPARTMENTS: [string, string[]][] = [
  ['Repos', ['Repository Security']],
  ['Secrets', ['Secret Intelligence']],
  ['Code', ['Code Analysis']],
  ['Risk', ['Risk Investigation']],
  ['Monitoring', ['Security Monitoring']],
  ['Fixes', ['Remediation', 'Executive Intelligence']],
];

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const HomeView: React.FC<HomeViewProps> = ({
  state, darkTheme, exploring, onExplore, onNavigate, selectedEmployeeId, onSelectEmployee, task, taskId, team, working,
}) => {
  const open = state.findings.filter(
    (f) => f.status !== 'resolved' && f.status !== 'dismissed' && f.verificationStatus !== 'false_positive',
  );
  const critical = open.filter((f) => f.severity === 'critical');
  const high = open.filter((f) => f.severity === 'high');
  const waiting = state.remediations.filter((r) => r.status === 'pending_approval').length;
  const running = state.investigations.filter((i) => i.status !== 'completed').length;
  const urgent = [...critical, ...high].slice(0, 6);
  const resolved = state.findings.filter((f) => f.status === 'resolved').length;

  const trend = [...HISTORY, { label: 'Today', critical: critical.length, high: high.length, resolved: 14 + resolved }];
  const throughput = DEPARTMENTS.map(([dept, names]) => ({
    dept,
    tasks: state.employees.filter((e) => names.includes(e.department)).reduce((n, e) => n + e.completedTasks, 0),
  }));
  const name = (id: string) => state.employees.find((e) => e.id === id)?.name ?? id;

  const stats = [
    { label: 'Critical issues', value: critical.length, tone: critical.length ? 'text-danger' : 'text-ok', to: 'secrets' as const },
    { label: 'Fixes to review', value: waiting, tone: waiting ? 'text-warn' : 'text-ok', to: 'remediation' as const },
    { label: 'Investigations', value: running, tone: 'text-ink', to: 'investigations' as const },
  ];
  const axis = { tick: { fill: 'var(--muted)', fontSize: 12 }, axisLine: false, tickLine: false } as const;
  const tip = {
    contentStyle: {
      background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, fontSize: 13, color: 'var(--ink)',
    },
    cursor: { fill: 'var(--sunken)', stroke: 'var(--line)' },
  };

  return (
    <div>
      <section className="relative h-[calc(100dvh-3.5rem)] min-h-[560px]">
        <OfficeView
          state={state}
          darkTheme={darkTheme}
          selectedEmployeeId={selectedEmployeeId}
          onSelectEmployee={onSelectEmployee}
          onInteract={onExplore}
          working={working}
          taskId={taskId}
          team={team}
          controlsClassName="bottom-24 sm:bottom-auto sm:top-4 sm:justify-end sm:pr-5 sm:pl-[21rem]"
        />

        {task ?? <div className="glass absolute left-3 right-3 top-3 sm:left-5 sm:right-auto sm:top-4 sm:w-76 rounded-2xl p-4 sm:p-5">
          <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink">{greeting()}</h1>
          <p className="mt-1 text-sm leading-relaxed text-ink-2">
            {critical.length
              ? `${plural(critical.length, 'critical issue')} need${critical.length === 1 ? 's' : ''} your attention.`
              : 'Nothing critical right now. The team is on watch.'}
          </p>
          <div className="mt-3 sm:mt-4 grid grid-cols-3 sm:grid-cols-1 gap-1">
            {stats.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => onNavigate(s.to)}
                className="group flex flex-col-reverse sm:flex-row sm:items-center rounded-xl px-2 sm:px-3 sm:-mx-3 py-1.5 sm:h-11 text-left hover:bg-ink/6 cursor-pointer"
              >
                <span className="flex-1 text-[13px] sm:text-sm text-ink-2 group-hover:text-ink">{s.label}</span>
                <span className={`font-display text-xl font-semibold tabular-nums ${s.tone}`}>{s.value}</span>
                <ChevronRight className="hidden sm:block ml-1.5 size-4 text-muted" />
              </button>
            ))}
          </div>
          {waiting > 0 && (
            <button type="button" onClick={() => onNavigate('remediation')} className="btn btn-primary mt-4 w-full hidden sm:inline-flex">
              Review {plural(waiting, 'fix', 'fixes')}
              <ArrowRight className="size-4" />
            </button>
          )}
        </div>}

        {exploring && !task && (
          <p className="pointer-events-none absolute bottom-24 left-1/2 -translate-x-1/2 hidden sm:block glass rounded-full px-4 py-2 text-[13px] text-ink-2 whitespace-nowrap">
            Select anyone to see what they are working on
          </p>
        )}
      </section>

      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 pt-10 pb-32 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          <section className="card lg:col-span-3 overflow-hidden">
            <header className="flex items-center justify-between gap-4 px-5 sm:px-6 pt-5 pb-3">
              <h2 className="section-title">Needs attention</h2>
              <button type="button" onClick={() => onNavigate('secrets')} className="link">
                See all {open.length}
              </button>
            </header>
            {urgent.length === 0 ? (
              <p className="px-6 pb-6 text-sm text-ink-2">No critical or high-severity issues are open.</p>
            ) : (
              <ul className="divide-y divide-line">
                {urgent.map((f) => (
                  <li key={f.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(f.remediationId ? 'remediation' : f.category === 'secret' ? 'secrets' : 'repositories')}
                      className="w-full flex items-center gap-4 px-5 sm:px-6 py-3.5 text-left hover:bg-sunken cursor-pointer"
                    >
                      <span className={`tag ${f.severity === 'critical' ? 'tag-danger' : 'tag-warn'}`}>
                        {f.severity === 'critical' ? 'Critical' : 'High'}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-ink truncate">{f.title}</span>
                        <span className="block text-[13px] text-muted truncate">
                          {f.filePath}{f.lineNumber > 0 ? `, line ${f.lineNumber}` : ''}
                        </span>
                      </span>
                      <span className="hidden sm:block text-[13px] text-ink-2 whitespace-nowrap">
                        {f.remediationId ? 'Fix ready' : 'No fix yet'}
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card lg:col-span-2 p-5 sm:p-6">
            <header className="flex items-center justify-between gap-4 mb-4">
              <h2 className="section-title">Team activity</h2>
              <button type="button" onClick={() => onNavigate('investigations')} className="link">See all</button>
            </header>
            <ol className="space-y-4">
              {(state.investigations[0]?.messages ?? []).slice(-5).reverse().map((m) => (
                <li key={m.id}>
                  <p className="text-sm text-ink">
                    <button type="button" onClick={() => onSelectEmployee(m.fromEmployeeId)} className="font-medium hover:underline cursor-pointer">
                      {name(m.fromEmployeeId)}
                    </button>
                    <span className="text-muted"> to {name(m.toEmployeeId)}</span>
                  </p>
                  <p className="text-[13px] leading-relaxed text-ink-2 line-clamp-2">{/[.?!]$/.test(m.subject) ? m.subject : `${m.subject}.`} {m.message}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <section className="card lg:col-span-3 p-5 sm:p-6">
            <h2 className="section-title">Open issues over time</h2>
            <p className="text-[13px] text-muted mb-4">Last two weeks</p>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 6, right: 8, left: -22, bottom: 0 }}>
                  <CartesianGrid stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="label" {...axis} />
                  <YAxis allowDecimals={false} {...axis} />
                  <Tooltip {...tip} />
                  <Area type="monotone" dataKey="high" name="High" stroke="var(--warn)" fill="var(--warn)" fillOpacity={0.08} strokeWidth={2} />
                  <Area type="monotone" dataKey="critical" name="Critical" stroke="var(--danger)" fill="var(--danger)" fillOpacity={0.08} strokeWidth={2} />
                  <Area type="monotone" dataKey="resolved" name="Resolved" stroke="var(--ok)" fill="var(--ok)" fillOpacity={0.08} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <ul className="mt-3 flex gap-5 text-[13px] text-ink-2">
              {[['bg-danger', 'Critical'], ['bg-warn', 'High'], ['bg-ok', 'Resolved']].map(([dot, label]) => (
                <li key={label} className="flex items-center gap-2"><span className={`size-2 rounded-full ${dot}`} />{label}</li>
              ))}
            </ul>
          </section>
          <section className="card lg:col-span-2 p-5 sm:p-6">
            <h2 className="section-title">Tasks completed</h2>
            <p className="text-[13px] text-muted mb-4">By team, all time</p>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={throughput} layout="vertical" margin={{ top: 0, right: 12, left: 18, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="dept" width={72} {...axis} />
                  <Tooltip {...tip} />
                  <Bar dataKey="tasks" name="Tasks" fill="var(--accent)" radius={[0, 6, 6, 0]} barSize={14} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
