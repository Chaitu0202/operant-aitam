import type { AIEmployee, ScanAnalysisResult, StudioAgentDraft, WorkspaceState } from '../types/netra';

/** Like fetch, but explains in plain words when NETRA's server is not running. */
export async function request(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new Error('NETRA has stopped running. Open start-netra.cmd in the NETRA folder, then try again.');
  }
}

/** Every answer may carry the updated workspace, and a plain explanation when something went wrong. */
export type Reply<T = unknown> = Partial<T> & { ok: boolean; state?: WorkspaceState; error?: string };

async function post<T = unknown>(url: string, body?: unknown): Promise<Reply<T>> {
  const res = await request(url, {
    method: 'POST',
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  return { ...(await res.json()), ok: res.ok };
}

export interface Upload {
  path: string;
  language: string;
  content: string;
}

export const api = {
  async readState(): Promise<WorkspaceState> {
    const res = await request('/api/state');
    if (!res.ok) throw new Error('Failed to load NETRA workspace state.');
    return res.json();
  },
  scan: (scan: { repositoryId?: string; files?: Upload[]; customName?: string }) =>
    post<{ scan: ScanAnalysisResult }>('/api/scan/analyze', scan),
  ask: (command: string) => post('/api/orchestrate', { command }),
  decideFix: (id: string, decision: 'approved' | 'rejected') => post(`/api/remediations/${id}/decision`, { decision }),
  toggleConnector: (id: string) => post(`/api/connectors/${id}/toggle`),
  connectService: (connectorId: string, name: string) =>
    post<{ scan: ScanAnalysisResult | null }>(`/api/connectors/${connectorId}/connect`, { name }),
  checkService: (connectorId: string) => post(`/api/connectors/${connectorId}/check`),
  removeService: (connectorId: string, name: string) => post(`/api/connectors/${connectorId}/remove`, { name }),
  disconnectRepository: (repositoryId: string) => post(`/api/repositories/${repositoryId}/disconnect`),
  assignTask: (employeeId: string, task: string) => post(`/api/employees/${employeeId}/assign`, { task }),
  draftEmployee: (description: string) => post<{ draft: StudioAgentDraft }>('/api/studio/generate-agent', { description }),
  publishEmployee: (draft: StudioAgentDraft) => post<{ employee: AIEmployee }>('/api/employees', draft),
};
