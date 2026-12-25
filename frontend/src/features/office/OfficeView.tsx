import React, { useEffect, useRef, useState } from 'react';
import { Footprints, Moon, Sun } from 'lucide-react';
import type { WorkspaceState } from '../../types/netra';
import type { CallSignal } from '../voice/useAgentCall';
import { createOffice, VIEWS, type Hover, type Office } from './scene/office';

interface OfficeViewProps {
  state: WorkspaceState;
  darkTheme: boolean;
  selectedEmployeeId: string | null;
  onSelectEmployee: (id: string) => void;
  focusRequest?: { employeeId: string; nonce: number } | null;
  onInteract?: () => void;
  call?: CallSignal | null;
  /** People on the current task. The camera starts in the war room, then rises to show everyone called in. */
  working?: { id: string; active: boolean }[];
  taskId?: number | null;
  /** Everyone who helped, so the camera can show them all. */
  team?: string[];
  /** Where the view buttons sit, so they never collide with the command bar. */
  controlsClassName?: string;
}

const STATUS: Record<string, { label: string; dot: string }> = {
  working: { label: 'Working', dot: 'bg-ok' },
  collaborating: { label: 'In the war room', dot: 'bg-info' },
  online: { label: 'Available', dot: 'bg-ok' },
  idle: { label: 'On standby', dot: 'bg-muted' },
  awaiting_approval: { label: 'Waiting for your approval', dot: 'bg-warn' },
};

export const OfficeView: React.FC<OfficeViewProps> = ({
  state, darkTheme, selectedEmployeeId, onSelectEmployee, focusRequest, onInteract, call = null, working, taskId = null, team, controlsClassName = 'bottom-4',
}) => {
  const mount = useRef<HTMLDivElement | null>(null);
  const office = useRef<Office | null>(null);
  const [view, setView] = useState<string | null>('overview');
  const [night, setNight] = useState(darkTheme);
  const [walking, setWalking] = useState(false);
  const [hover, setHover] = useState<Hover | null>(null);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const latest = useRef({ state, onSelectEmployee, onInteract });
  latest.current = { state, onSelectEmployee, onInteract };

  useEffect(() => {
    // Let the page paint first; building the scene takes a moment.
    const timer = window.setTimeout(() => {
      if (!mount.current) return;
      try {
        office.current = createOffice(mount.current, latest.current.state.employees, darkTheme, {
          onSelect: (id) => latest.current.onSelectEmployee(id),
          onHover: setHover,
          onView: setView,
          onInteract: () => latest.current.onInteract?.(),
          onLost: (lost) => setProblem(lost ? 'The graphics driver paused the 3D view. It will resume on its own.' : null),
        });
        setReady(true);
      } catch (err) {
        console.error('3D office failed to start:', err);
        setProblem('This browser could not start 3D graphics. Everything else still works.');
      }
    }, 30);
    return () => {
      window.clearTimeout(timer);
      office.current?.dispose();
      office.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const open = state.findings.filter((f) => f.status !== 'resolved' && f.status !== 'dismissed');
    const count = (severity: string) => open.filter((f) => f.severity === severity).length;
    office.current?.setEmployees(state.employees);
    office.current?.setStats({
      activeEmployees: state.employees.filter((e) => e.status !== 'idle').length,
      totalEmployees: state.employees.length,
      critical: count('critical'),
      high: count('high'),
      medium: count('medium'),
      pendingRemediations: state.remediations.filter((r) => r.status === 'pending_approval').length,
      repositoryName: state.repositories[0]?.name ?? '',
    });
  }, [state, ready]);

  useEffect(() => office.current?.setSelected(selectedEmployeeId), [selectedEmployeeId, ready]);
  useEffect(() => office.current?.setNight(night), [night, ready]);
  useEffect(() => setNight(darkTheme), [darkTheme]);
  useEffect(() => {
    if (ready && focusRequest) office.current?.focus(focusRequest.employeeId);
  }, [focusRequest, ready]);

  useEffect(() => office.current?.setCall(call), [call, ready]);

  useEffect(() => office.current?.setWorking(working ?? []), [working, ready]);
  useEffect(() => {
    if (!ready || taskId === null) return;
    setWalking(false);
    const panel = mount.current?.parentElement?.parentElement?.querySelector<HTMLElement>('[data-task-panel]');
    const wide = window.matchMedia('(min-width: 640px)').matches;
    office.current?.setInset(wide && panel ? panel.offsetWidth + 20 : 0, !wide && panel ? (mount.current?.clientHeight ?? 0) * 0.45 : 0);
    if (team?.length) office.current?.frame(team);
    else office.current?.goTo('war-room');
  }, [taskId, team, ready]);
  useEffect(() => {
    if (taskId === null) office.current?.setInset(0, 0);
  }, [taskId]);

  const person = hover && state.employees.find((e) => e.id === hover.id);
  const status = person ? STATUS[person.status] ?? STATUS.online : null;
  const pill = 'h-9 px-3.5 rounded-full text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer';

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#cfd3d4] dark:bg-[#14171a]">
      <div
        ref={mount}
        role="img"
        aria-label="3D view of the NETRA office. The Team page lists the same people as text."
        className={`absolute inset-0 transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}
      />
      {!ready && !problem && (
        <p className="absolute inset-0 grid place-items-center text-sm text-ink-2">Preparing the office…</p>
      )}
      {problem && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center bg-surface">
          <p className="max-w-sm text-sm text-ink-2">{problem}</p>
        </div>
      )}

      {person && status && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full glass rounded-xl px-3.5 py-2.5 w-max max-w-60"
          style={{ left: hover.x, top: Math.max(96, hover.y - 18) }}
        >
          <p className="text-sm font-semibold text-ink">{person.name}</p>
          <p className="text-[13px] text-ink-2">{person.designation}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink">
            <span className={`size-2 rounded-full ${status.dot}`} />
            {status.label}
          </p>
        </div>
      )}

      {walking && (
        <p className="absolute left-1/2 top-20 z-10 -translate-x-1/2 glass rounded-full px-4 py-2 text-[13px] text-ink whitespace-nowrap">
          Move with W A S D or arrow keys. Drag to look around.
        </p>
      )}

      <div className={`absolute inset-x-0 z-10 flex justify-center px-3 pointer-events-none ${controlsClassName}`}>
        <div className="pointer-events-auto glass rounded-full p-1 flex items-center gap-0.5 max-w-full overflow-x-auto no-scrollbar">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={view === v.id}
              onClick={() => {
                setWalking(false);
                office.current?.goTo(v.id);
              }}
              className={`${pill} ${view === v.id ? 'bg-ink text-canvas' : 'text-ink-2 hover:text-ink hover:bg-ink/8'}`}
            >
              {v.label}
            </button>
          ))}
          <span className="w-px h-5 mx-1 bg-line shrink-0" />
          <button
            type="button"
            aria-pressed={walking}
            onClick={() => {
              office.current?.setWalking(!walking);
              setWalking(!walking);
            }}
            className={`${pill} hidden md:inline-flex items-center gap-1.5 ${walking ? 'bg-ink text-canvas' : 'text-ink-2 hover:text-ink hover:bg-ink/8'}`}
          >
            <Footprints className="size-4" />
            Walk around
          </button>
          <button
            type="button"
            onClick={() => setNight((v) => !v)}
            aria-label={night ? 'Switch the office to daytime' : 'Switch the office to evening'}
            title={night ? 'Daytime' : 'Evening'}
            className="size-9 shrink-0 grid place-items-center rounded-full text-ink-2 hover:text-ink hover:bg-ink/8 cursor-pointer"
          >
            {night ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
