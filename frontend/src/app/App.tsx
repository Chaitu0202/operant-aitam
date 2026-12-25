import { useEffect, useRef, useState } from 'react';
import { CommandCenterView } from '../features/chat/CommandCenterView';
import { CommandBar } from '../features/command/CommandBar';
import { readIntent } from '../features/command/intents';
import { HomeView } from '../features/home/HomeView';
import { OfficeView } from '../features/office/OfficeView';
import { TaskPanel } from '../features/progress/TaskPanel';
import { stepsFromMessage, stepsFromScan, useTask } from '../features/progress/useTask';
import { RepositoryView } from '../features/repositories/RepositoryView';
import { InvestigationsView } from '../features/security/InvestigationsView';
import { MonitoringView } from '../features/security/MonitoringView';
import { RemediationView } from '../features/security/RemediationView';
import { RiskIntelligenceView } from '../features/security/RiskIntelligenceView';
import { SecretDetectionView } from '../features/security/SecretDetectionView';
import { AuditLogsView } from '../features/settings/AuditLogsView';
import { ConnectorsView } from '../features/settings/ConnectorsView';
import { ReportsView } from '../features/settings/ReportsView';
import { SettingsView } from '../features/settings/SettingsView';
import { EmployeeDetailDrawer } from '../features/team/EmployeeDetailDrawer';
import { EmployeeStudioView } from '../features/team/EmployeeStudioView';
import { WorkforceView } from '../features/team/WorkforceView';
import { CallDock } from '../features/voice/CallDock';
import { useAgentCall } from '../features/voice/useAgentCall';
import { api, type Reply, type Upload } from '../lib/api';
import type { NavigationSection, StudioAgentDraft, WorkspaceState } from '../types/netra';
import { TITLES } from './navigation';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { useTheme } from './useTheme';

export default function App() {
  const { darkTheme, setDarkTheme, toggleTheme } = useTheme();
  const [section, setSection] = useState<NavigationSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [state, setShownState] = useState<WorkspaceState | null>(null);
  const changes = useRef(0);
  const setState = (next: WorkspaceState) => {
    changes.current += 1;
    setShownState(next);
  };
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ employeeId: string; nonce: number } | null>(null);
  const [exploring, setExploring] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef(0);
  const voice = useAgentCall();
  const work = useTask();
  const [scanning, setScanning] = useState(false);
  const [orchestrating, setOrchestrating] = useState(false);

  // Load initial workspace state backed by real server-side scanner
  useEffect(() => {
    api.readState()
      .then((data: WorkspaceState) => setState(data))
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Unable to connect to NETRA backend.'));
  }, []);

  // Connected services are checked in the background, so look for new results now and then.
  const hasLiveService = state?.connectors.some((c) => c.monitoring) ?? false;
  useEffect(() => {
    if (!hasLiveService) return;
    const timer = window.setInterval(async () => {
      if (document.hidden) return;
      const before = changes.current;
      const latest = await api.readState().catch(() => null);
      // Anything the person did in the meantime is newer.
      if (latest && changes.current === before) setShownState(latest);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [hasLiveService]);

  const say = (text: string) => {
    window.clearTimeout(noticeTimer.current);
    setNotice(text);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 4500);
  };

  // Scrolling past the office, or touching it, moves the command bar out of the way.
  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY > 24) setExploring(true);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const go = (next: NavigationSection) => {
    setSection(next);
    setMobileNavOpen(false);
    setExploring(false);
    window.scrollTo(0, 0);
  };

  const handleRunScan = async (
    repositoryId?: string,
    uploadedFiles?: Upload[],
    customName?: string,
  ) => {
    setScanning(true);
    // Beside the office, the scan shows its progress instead of a short notice.
    const taskId = section === 'overview' || section === 'office' ? openTask(uploadedFiles ? `Scan ${customName ?? 'your files'}` : 'Security scan', 'scan') : null;
    try {
      const { ok, error, state: next, scan } = await api.scan({ repositoryId, files: uploadedFiles, customName });
      if (!ok || !next || !scan) throw new Error(error);
      setState(next);
      const found = scan.truePositives;
      const summary = `Scan finished: ${found} ${found === 1 ? 'issue' : 'issues'} in ${scan.scannedFiles} ${scan.scannedFiles === 1 ? 'file' : 'files'}.`;
      if (taskId === null) say(summary);
      else work.complete(taskId, { steps: stepsFromScan(scan), answer: summary, next: [], canReview: scan.remediations.length > 0 });
    } catch (err) {
      const problem = `The scan did not finish. ${err instanceof Error && err.message ? err.message : 'Check that the server is running.'}`;
      if (taskId === null) say(problem);
      else work.fail(taskId, problem);
    } finally {
      setScanning(false);
    }
  };

  const openTask = (title: string, kind: 'question' | 'scan') => {
    setExploring(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return work.begin(title, kind);
  };

  const handleOrchestrate = async (command: string, taskId: number | null) => {
    setOrchestrating(true);
    setPending(command);
    try {
      const { ok, error, state: next } = await api.ask(command);
      if (next) setState(next);
      if (!ok || !next) {
        const problem = error ?? 'NETRA could not process that.';
        if (taskId !== null) work.fail(taskId, problem);
        else if (!next) say(problem);
        return;
      }
      const reply = next.commandHistory.at(-1);
      if (taskId !== null && reply) {
        work.complete(taskId, {
          steps: stepsFromMessage(reply, next),
          answer: reply.content,
          next: reply.recommendations ?? [],
          canReview: Boolean(reply.approvalPrompt),
        });
      }
    } catch (err) {
      const problem = err instanceof Error ? err.message : 'NETRA could not process that.';
      if (taskId !== null) work.fail(taskId, problem);
      else say(problem);
    } finally {
      setPending(null);
      setOrchestrating(false);
    }
  };

  const apply = async (change: Promise<Reply>) => {
    const { state: next, error } = await change;
    if (next) setState(next);
    return error;
  };

  const handleRemediationDecision = async (id: string, decision: 'approved' | 'rejected') => {
    await apply(api.decideFix(id, decision));
  };

  /** Returns what went wrong, if anything. */
  const changeService = async (change: Promise<Reply>) => {
    try {
      return await apply(change);
    } catch (err) {
      return err instanceof Error ? err.message : 'That did not work. Try again.';
    }
  };

  const handleConnectService = async (connectorId: string, name: string) => {
    const call = api.connectService(connectorId, name);
    const error = await changeService(call);
    if (error) return error;
    const { scan } = await call;
    say(scan ? `Connected. ${scan.truePositives} ${scan.truePositives === 1 ? 'issue' : 'issues'} found.` : 'Connected. Test message sent.');
  };

  const handleDisconnectRepository = async (id: string) => {
    const error = await apply(api.disconnectRepository(id));
    if (error) say(error);
  };

  const handleAssignTask = async (employeeId: string, task: string) => {
    const error = await apply(api.assignTask(employeeId, task));
    if (error) say(error);
  };

  const handlePublishEmployee = async (draft: StudioAgentDraft) => {
    await apply(api.publishEmployee(draft));
  };

  const locateInOffice = (employeeId: string) => {
    go('office');
    setSelectedEmployeeId(employeeId);
    setFocusRequest({ employeeId, nonce: Date.now() });
  };

  // Without a chosen person, the operations coordinator answers.
  const callPerson = (id: string | null, demo = false) => {
    if (!state) return;
    const emp = state.employees.find((e) => e.id === (id ?? 'EMP-12')) ?? state.employees[0];
    const open = state.findings.filter(
      (f) => f.status !== 'resolved' && f.status !== 'dismissed' && f.verificationStatus !== 'false_positive',
    );
    if (section !== 'office') go('office');
    work.close();
    setSelectedEmployeeId(null);
    void (demo ? voice.startDemo : voice.start)(
      { id: emp.id, name: emp.name, role: emp.designation },
      { critical: open.filter((f) => f.severity === 'critical').length, fixes: pendingRemCount },
    );
  };

  const ask = (text: string) => {
    // The office shows progress where it was asked. Other pages continue in Chat.
    if (section === 'overview' || section === 'office') {
      void handleOrchestrate(text, openTask(text, 'question'));
      return;
    }
    go('command');
    void handleOrchestrate(text, null);
  };

  const handleCommand = (text: string) => {
    const intent = readIntent(text, state?.employees ?? []);
    if (!intent) return ask(text);
    if (intent.type === 'open') go(intent.section);
    else if (intent.type === 'person') locateInOffice(intent.id);
    else if (intent.type === 'call') callPerson(intent.id);
    else if (intent.type === 'theme') setDarkTheme(intent.dark);
    else {
      if (section !== 'overview' && section !== 'office') say('Scanning your repository…');
      void handleRunScan(state?.repositories[0]?.id);
    }
  };

  const handleFiles = async (files: File[]) => {
    const uploads = await Promise.all(
      files.map(async (f) => ({ path: f.name, language: f.name.split('.').pop() || 'text', content: await f.text() })),
    );
    say(`Scanning ${uploads.length} ${uploads.length === 1 ? 'file' : 'files'}…`);
    await handleRunScan(undefined, uploads, `upload-${uploads[0].path.replace(/[^a-zA-Z0-9-]/g, '-').slice(0, 24)}`);
    go('repositories');
  };

  const selectedEmployee = state?.employees.find((e) => e.id === selectedEmployeeId) ?? null;
  const pendingRemCount = state?.remediations.filter((r) => r.status === 'pending_approval').length ?? 0;

  const taskPanel = work.task && state && (
    <TaskPanel
      task={work.task}
      employees={state.employees}
      onSelectEmployee={setSelectedEmployeeId}
      onClose={() => {
        work.close();
        setExploring(false);
      }}
      onRetry={() => (work.task!.kind === 'scan' ? void handleRunScan(state.repositories[0]?.id) : ask(work.task!.title))}
      onReview={() => go('remediation')}
      onOpenChat={() => go('command')}
    />
  );

  const centered = section === 'overview' && !exploring;

  return (
    <div className={`min-h-screen flex bg-canvas text-ink ${selectedEmployee ? 'with-drawer' : ''}`}>
      <Sidebar
        section={section}
        open={mobileNavOpen}
        waitingFixes={pendingRemCount}
        onNavigate={go}
        onClose={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          title={TITLES[section]}
          ready={state !== null}
          scanning={scanning}
          talking={voice.call !== null}
          darkTheme={darkTheme}
          onOpenMenu={() => setMobileNavOpen(true)}
          onTalk={() => callPerson(null)}
          onScan={() => void handleRunScan(state?.repositories[0]?.id)}
          onToggleTheme={toggleTheme}
        />

        <main className="flex-1 flex flex-col">
          {loadError ? (
            <div className="m-auto max-w-sm p-8 text-center">
              <p className="section-title">NETRA could not load</p>
              <p className="mt-1 text-sm text-ink-2">{loadError}</p>
              <button type="button" onClick={() => window.location.reload()} className="btn btn-primary mt-4">Try again</button>
            </div>
          ) : !state ? (
            <p className="m-auto text-sm text-ink-2">Opening your workspace…</p>
          ) : section === 'overview' ? (
            <HomeView
              state={state}
              darkTheme={darkTheme}
              exploring={exploring}
              onExplore={() => setExploring(true)}
              onNavigate={go}
              selectedEmployeeId={selectedEmployeeId}
              onSelectEmployee={setSelectedEmployeeId}
              task={taskPanel}
              taskId={work.task?.id ?? null}
              team={work.team}
              working={work.working}
            />
          ) : section === 'office' ? (
            <section className="relative h-[calc(100dvh-3.5rem)]">
              <OfficeView
                state={state}
                darkTheme={darkTheme}
                selectedEmployeeId={selectedEmployeeId}
                onSelectEmployee={setSelectedEmployeeId}
                focusRequest={focusRequest}
                call={voice.call?.signal ?? null}
                controlsClassName="top-4"
                working={work.working}
                taskId={work.task?.id ?? null}
                team={work.team}
              />
              {taskPanel}
            </section>
          ) : (
            <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 pt-8 pb-32">
              {section === 'workforce' && (
                <WorkforceView
                  employees={state.employees}
                  findings={state.findings}
                  auditLogs={state.auditLogs}
                  investigations={state.investigations}
                  onSelectEmployee={(id) => setSelectedEmployeeId(id)}
                  onLocateInOffice={locateInOffice}
                  onNavigate={go}
                  onOpenVoiceCall={(empId) => callPerson(empId ?? null)}
                />
              )}

              {section === 'command' && (
                <CommandCenterView
                  state={state}
                  pending={pending}
                  onNavigate={go}
                  onSelectEmployee={(id) => setSelectedEmployeeId(id)}
                />
              )}

              {section === 'studio' && (
                <EmployeeStudioView
                  onPublishEmployee={handlePublishEmployee}
                  onNavigateToOffice={() => go('office')}
                />
              )}

              {section === 'repositories' && (
                <RepositoryView
                  repositories={state.repositories}
                  findings={state.findings}
                  onRunScan={handleRunScan}
                  scanning={scanning}
                />
              )}

              {section === 'secrets' && (
                <SecretDetectionView
                  state={state}
                  onSelectEmployee={(id) => setSelectedEmployeeId(id)}
                />
              )}

              {section === 'investigations' && (
                <InvestigationsView
                  state={state}
                  onSelectEmployee={(id) => setSelectedEmployeeId(id)}
                />
              )}

              {section === 'risk' && <RiskIntelligenceView state={state} />}

              {section === 'remediation' && (
                <RemediationView state={state} onDecide={handleRemediationDecision} />
              )}

              {section === 'monitoring' && (
                <MonitoringView
                  state={state}
                  onRunScan={() => handleRunScan(state.repositories[0]?.id)}
                />
              )}

              {section === 'connectors' && (
                <ConnectorsView
                  connectors={state.connectors}
                  repositories={state.repositories}
                  scanning={scanning}
                  onConnect={handleConnectService}
                  onCheck={(id) => changeService(api.checkService(id))}
                  onRemove={(id, name) => changeService(api.removeService(id, name))}
                  onToggle={(id) => changeService(api.toggleConnector(id))}
                  onScanRepository={(id) => handleRunScan(id)}
                  onRemoveRepository={handleDisconnectRepository}
                />
              )}

              {section === 'reports' && <ReportsView state={state} />}

              {section === 'audit' && <AuditLogsView state={state} />}

              {section === 'settings' && (
                <SettingsView darkTheme={darkTheme} onToggleTheme={toggleTheme} />
              )}
            </div>
          )}
        </main>
      </div>

      {voice.call && (
        <CallDock
          call={voice.call}
          onEnd={voice.end}
          onClose={voice.close}
          onMute={voice.toggleMute}
          onCall={() => callPerson(voice.call!.person.id)}
          onDemo={() => callPerson(voice.call!.person.id, true)}
        />
      )}
      {state && !voice.call && <CommandBar busy={orchestrating || scanning} centered={centered} onSubmit={handleCommand} onFiles={handleFiles} />}

      <p
        role="status"
        className={`fixed left-1/2 top-18 z-[60] -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm text-canvas shadow-lg transition-opacity duration-200 max-w-[92vw] ${
          notice ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {notice}
      </p>

      {/* Employee Detail Slide-Over Profile Drawer */}
      {state && (
        <EmployeeDetailDrawer
          employee={selectedEmployee}
          allEmployees={state.employees}
          findings={state.findings}
          onClose={() => setSelectedEmployeeId(null)}
          onFocusInOffice={locateInOffice}
          onAssignTask={handleAssignTask}
          onCallEmployee={callPerson}
          onOpenCommand={(prompt) => {
            setSelectedEmployeeId(null);
            ask(prompt);
          }}
        />
      )}

    </div>
  );
}
