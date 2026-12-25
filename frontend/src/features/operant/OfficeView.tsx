import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Video } from 'lucide-react';
import type { WorkspaceState } from '../../types/netra';
import type { CallSignal } from '../voice/useAgentCall';
import { createOffice, VIEWS, type Hover, type Office } from './scene/office';

interface OfficeViewProps {
  angleChanged?:(id:string|null)=>void; roomRequest?: {id:string;time:number}|null; state: WorkspaceState & { business?: import('./textures').CommandWallStats['business'] };
  darkTheme: boolean;
  selectedEmployeeId: string | null;
  onSelectEmployee: (id: string) => void;
  focusRequest?: { employeeId: string; nonce: number } | null;
  onInteract?: () => void;
  call?: CallSignal | null;
  /** People on the current task. The camera starts in the boardroom, then rises to show everyone called in. */
  working?: { id: string; active: boolean; note?: string }[];
  taskId?: number | null;
  /** Everyone who helped, so the camera can show them all. */
  team?: string[];
  /** Where the view buttons sit, so they never collide with the command bar. */
  controlsClassName?: string;
  /** Co-Operant in the office. `id` is the person it is with, `trip` changes on each visit, `from` is who is speaking. */
  guide?: { id?: string; trip?: number; from?: string } | null;
  guideArrived?: (trip: number) => void;
  /** Start with the camera going along with Co-Operant. */
  followGuide?: boolean;
}

const STATUS: Record<string, { label: string; dot: string }> = {
  working: { label: 'Working', dot: 'bg-ok' },
  collaborating: { label: 'In the War Room', dot: 'bg-info' },
  online: { label: 'Available', dot: 'bg-ok' },
  idle: { label: 'On standby', dot: 'bg-muted' },
  awaiting_approval: { label: 'Waiting for your approval', dot: 'bg-warn' },
};

export const OfficeView: React.FC<OfficeViewProps> = ({
  angleChanged, roomRequest, state, darkTheme, selectedEmployeeId, onSelectEmployee, focusRequest, onInteract, call = null, working, taskId = null, team, guide = null, guideArrived, followGuide = false,
}) => {
  const mount = useRef<HTMLDivElement | null>(null);
  const office = useRef<Office | null>(null);
  const [view, setView] = useState<string | null>('overview');
  const [night, setNight] = useState(darkTheme);
  const [walking, setWalking] = useState(false);
  const [hover, setHover] = useState<Hover | null>(null);
  const [ready, setReady] = useState(false);
  const [following, setFollowing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const latest = useRef({ state, onSelectEmployee, onInteract, angleChanged, guideArrived });
  latest.current = { state, onSelectEmployee, onInteract, angleChanged, guideArrived };

  useEffect(() => {
    // Let the page paint first; building the scene takes a moment.
    const timer = window.setTimeout(() => {
      if (!mount.current) return;
      try {
        office.current = createOffice(mount.current, latest.current.state.employees, darkTheme, {
          onSelect: (id) => latest.current.onSelectEmployee(id),
          onHover: setHover,
          onView: id=>{setView(id);latest.current.angleChanged?.(id)},
          onInteract: () => latest.current.onInteract?.(),
          onArrive: (trip) => latest.current.guideArrived?.(trip),
          onFollowGuide: setFollowing,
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
      business: state.business, activeEmployees: state.employees.filter((e) => e.status !== 'idle').length,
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

  useEffect(() => office.current?.setGuide(Boolean(guide), guide?.id, guide?.trip), [Boolean(guide), guide?.id, guide?.trip, ready]);
  useEffect(() => {
    if (ready && guide && followGuide) office.current?.followGuide();
  }, [ready, Boolean(guide), followGuide]);
  useEffect(() => office.current?.setTalking(guide?.from ?? null), [guide?.from, guide?.trip, ready]);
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

  useEffect(()=>{if(ready && roomRequest){setWalking(false);office.current?.goTo(roomRequest.id)}},[ready,roomRequest]);
  const person = hover && state.employees.find((e) => e.id === hover.id);
  const status = person ? STATUS[person.status] ?? STATUS.online : null;

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#cfd3d4] dark:bg-[#14171a]">
      <div
        ref={mount}
        role="group"
        aria-label="3D view of the Operant office. The Team page lists the same people as text."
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
          <p className="text-[13px] text-ink-2">{person.department}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink">
            <span className={`size-2 rounded-full ${status.dot}`} />
            {(person as typeof person & {activityLabel?:string}).activityLabel || status.label}
          </p>
        </div>
      )}

      {walking && (
        <p className="absolute left-1/2 top-20 z-10 -translate-x-1/2 glass rounded-full px-4 py-2 text-[13px] text-ink whitespace-nowrap">
          Move with W A S D or arrow keys. Drag to look around.
        </p>
      )}

      <div className="cameraBar">
{VIEWS.filter(v=>!v.id.startsWith('cabin')).map(v=><button key={v.id} aria-pressed={!walking&&view===v.id} onClick={()=>{setWalking(false);office.current?.setWalking(false);office.current?.goTo(v.id)}}>{v.label}</button>)}
<button aria-pressed={walking} onClick={()=>{office.current?.setWalking(!walking);setWalking(!walking)}}>Walk around</button>
        <label title="Camera angle"><Video size={16}/>{following&&guide?'With Co-Operant':walking?'Walk around':VIEWS.find(v=>v.id===view)?.label||'Free view'}<ChevronDown size={15}/>
          <select aria-label="Camera angle" value={following&&guide?'guide':walking?'walk':view||''} onChange={e=>{
            const k=e.target.value;
            if(k==='guide'){setWalking(false);office.current?.followGuide();return}
            setWalking(k==='walk');
            office.current?.setWalking(k==='walk');
            if(k!=='walk')office.current?.goTo(k);
          }}>
            <option disabled value="">Free view</option>
            {guide&&<option value="guide">With Co-Operant</option>}
            {VIEWS.map(v=><option key={v.id} value={v.id}>{v.label}</option>)}
            <option value="walk">Walk around</option>
          </select>
        </label>
        
      </div>
    </div>
  );
};



