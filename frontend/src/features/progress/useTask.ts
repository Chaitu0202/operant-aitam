import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CommandMessage, ScanAnalysisResult, WorkspaceState } from '../../types/netra';

export interface TaskStep {
  employeeId: string;
  action: string;
  result: string;
}

export interface Task {
  id: number;
  title: string;
  kind: 'question' | 'scan';
  /** thinking: waiting for the server. showing: walking through who did what. */
  phase: 'thinking' | 'showing' | 'done' | 'error';
  startedAt: number;
  steps: TaskStep[];
  /** How many steps have been shown as finished. */
  finished: number;
  answer: string;
  next: string[];
  canReview: boolean;
}

const COORDINATOR = 'EMP-12';
const STEP_MS = 1400;
const LONGEST_MS = 6000;

/** Who contributed to an answer, from what the server returned. */
export function stepsFromMessage(message: CommandMessage, state: WorkspaceState): TaskStep[] {
  const known = new Set(state.employees.map((e) => e.id));
  const steps = new Map<string, TaskStep>();
  for (const s of message.steps ?? []) {
    if (known.has(s.employeeId) && !steps.has(s.employeeId)) {
      steps.set(s.employeeId, { employeeId: s.employeeId, action: s.action, result: s.outputSummary });
    }
  }
  return steps.size
    ? [...steps.values()]
    : [{ employeeId: COORDINATOR, action: 'Answered your question', result: 'Nobody else was needed for this one.' }];
}

/** Every number here is counted from the finished scan. */
export function stepsFromScan(scan: ScanAnalysisResult): TaskStep[] {
  const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const real = scan.findings.filter((f) => f.verificationStatus !== 'false_positive');
  const of = (category: string) => real.filter((f) => f.category === category).length;
  return [
    { employeeId: 'EMP-01', action: 'Mapped the files', result: `${count(scan.scannedFiles, 'file')}, ${count(scan.scannedLines, 'line')}` },
    { employeeId: 'EMP-02', action: 'Searched for exposed keys', result: `${count(of('secret'), 'key')} found` },
    { employeeId: 'EMP-04', action: 'Ruled out example keys', result: `${count(scan.falsePositives, 'example')} ignored` },
    { employeeId: 'EMP-05', action: 'Reviewed the code', result: `${count(of('code_pattern') + of('infrastructure'), 'issue')} in code and configuration` },
    { employeeId: 'EMP-08', action: 'Ranked the issues', result: `${scan.criticalCount} critical, ${scan.highCount} high` },
    { employeeId: 'EMP-10', action: 'Drafted the fixes', result: `${count(scan.remediations.length, 'fix', 'fixes')} drafted` },
  ];
}

/** The question or scan being worked on, shown beside the office. */
export function useTask() {
  const [task, setTask] = useState<Task | null>(null);
  const timer = useRef(0);
  const current = useRef(0);

  const change = useCallback((id: number, next: Partial<Task>) => {
    setTask((t) => (t?.id === id ? { ...t, ...next } : t));
  }, []);

  const begin = useCallback((title: string, kind: Task['kind']): number => {
    window.clearInterval(timer.current);
    const id = ++current.current;
    setTask({
      id, title, kind, phase: 'thinking', startedAt: Date.now(), steps: [], finished: 0, answer: '', next: [], canReview: false,
    });
    return id;
  }, []);

  const complete = useCallback((id: number, outcome: Pick<Task, 'steps' | 'answer' | 'next' | 'canReview'>) => {
    if (id !== current.current) return;
    const { length } = outcome.steps;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || length < 2) {
      change(id, { ...outcome, phase: 'done', finished: length });
      return;
    }
    change(id, { ...outcome, phase: 'showing', finished: 0 });
    let finished = 0;
    timer.current = window.setInterval(() => {
      finished += 1;
      if (finished >= length) window.clearInterval(timer.current);
      change(id, { finished, phase: finished >= length ? 'done' : 'showing' });
    }, Math.min(STEP_MS, LONGEST_MS / length));
  }, [change]);

  const fail = useCallback((id: number, message: string) => {
    change(id, { phase: 'error', answer: message });
  }, [change]);

  const close = useCallback(() => {
    window.clearInterval(timer.current);
    current.current += 1;
    setTask(null);
  }, []);

  useEffect(() => () => window.clearInterval(timer.current), []);

  /** People to light up in the office: everyone so far, with the current one brightest. */
  const working = useMemo(() => {
    if (!task || task.phase === 'error') return [];
    if (task.phase === 'thinking') return [{ id: COORDINATOR, active: true }];
    return task.steps
      .slice(0, task.finished + 1)
      .map((s, i) => ({ id: s.employeeId, active: task.phase === 'showing' && i === task.finished }));
  }, [task]);

  const steps = task?.steps;
  const team = useMemo(() => steps?.map((s) => s.employeeId), [steps]);

  return { task, working, team, begin, complete, fail, close };
}
