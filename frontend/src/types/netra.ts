export type NavigationSection =
  | 'overview'
  | 'office'
  | 'workforce'
  | 'command'
  | 'studio'
  | 'repositories'
  | 'secrets'
  | 'investigations'
  | 'risk'
  | 'remediation'
  | 'monitoring'
  | 'connectors'
  | 'reports'
  | 'audit'
  | 'settings';

export type EmployeeStatus = 'working' | 'collaborating' | 'online' | 'idle' | 'awaiting_approval';

export type DepartmentName =
  | 'Repository Security'
  | 'Secret Intelligence'
  | 'Code Analysis'
  | 'Risk Investigation'
  | 'Exposure Intelligence'
  | 'Remediation'
  | 'Security Monitoring'
  | 'Cloud and Infrastructure Security'
  | 'Compliance and Incident Response'
  | 'Executive Intelligence';

export interface EmployeeAppearance {
  skinTone: string;
  hairColor: string;
  hairStyle: 'short' | 'parted' | 'bun' | 'bob' | 'crop' | 'waves';
  jacketColor: string;
  shirtColor: string;
  trouserColor: string;
  accentColor: string;
  gender: 'female' | 'male';
  heightScale: number;
  hasGlasses?: boolean;
}

export interface AIEmployee {
  id: string;
  name: string;
  designation: string;
  department: DepartmentName;
  group: 'core' | 'enterprise' | 'custom';
  status: EmployeeStatus;
  currentTask: string;
  currentActivity: string;
  profile: string;
  responsibilities: string[];
  skills: string[];
  tools: string[];
  permissions: string[];
  reportingTo: string;
  deskZone: DepartmentName;
  deskPosition: [number, number, number];
  deskRotation: number;
  seatLabel: string;
  completedTasks: number;
  findingsCount: number;
  precisionRate: number;
  avgResponseSec: number;
  lastActiveAt: string;
  recentWork: {
    id: string;
    summary: string;
    timestamp: string;
    outcome: 'verified' | 'resolved' | 'escalated' | 'in_progress';
  }[];
  appearance: EmployeeAppearance;
  schedule?: string;
  escalationRule?: string;
  instructions?: string;
}

export type SeverityLevel = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type FindingCategory =
  | 'secret'
  | 'sensitive_data'
  | 'code_pattern'
  | 'infrastructure'
  | 'git_history';

export type VerificationStatus = 'verified_true_positive' | 'false_positive' | 'needs_review';

export interface SecurityFinding {
  id: string;
  title: string;
  category: FindingCategory;
  severity: SeverityLevel;
  confidence: number;
  entropy?: number;
  repository: string;
  filePath: string;
  lineNumber: number;
  maskedPreview: string;
  detectionMethod: string;
  verificationStatus: VerificationStatus;
  verificationReason: string;
  assignedEmployeeId: string;
  correlatedIds: string[];
  exposureScope: string[];
  historicalCommit?: {
    hash: string;
    author: string;
    date: string;
    message: string;
    stillInHistory: boolean;
  };
  recommendedAction: string;
  remediationId?: string;
  detectedAt: string;
  status: 'open' | 'in_remediation' | 'resolved' | 'dismissed';
}

export interface RemediationItem {
  id: string;
  findingId: string;
  title: string;
  filePath: string;
  severity: SeverityLevel;
  preparedBy: string;
  rationale: string;
  diffBefore: string;
  diffAfter: string;
  status: 'pending_approval' | 'approved' | 'rejected' | 'applied';
  decidedBy?: string;
  decidedAt?: string;
  decisionNote?: string;
  createdAt: string;
}

export interface CollaborationMessage {
  id: string;
  investigationId: string;
  fromEmployeeId: string;
  toEmployeeId: string;
  timestamp: string;
  subject: string;
  message: string;
  handoffType: 'assignment' | 'finding' | 'verification' | 'correlation' | 'escalation' | 'patch_ready' | 'summary';
  status: 'completed' | 'active' | 'pending';
}

export interface InvestigationTaskStep {
  id: string;
  order: number;
  employeeId: string;
  action: string;
  status: 'completed' | 'running' | 'pending' | 'awaiting_approval';
  durationLabel: string;
  outputSummary: string;
  dependsOn?: string[];
}

export interface SecurityInvestigation {
  id: string;
  title: string;
  command: string;
  repository: string;
  status: 'running' | 'awaiting_approval' | 'completed';
  startedAt: string;
  completedAt?: string;
  executiveSummary: string;
  steps: InvestigationTaskStep[];
  messages: CollaborationMessage[];
  findingIds: string[];
  activeEmployeeIds: string[];
}

export interface CommandMessage {
  id: string;
  role: 'user' | 'netra' | 'error';
  content: string;
  timestamp: string;
  investigationId?: string;
  delegatedEmployeeIds?: string[];
  referencedFindingIds?: string[];
  recommendations?: string[];
  approvalPrompt?: {
    remediationId: string;
    title: string;
  };
  steps?: InvestigationTaskStep[];
  handoffs?: { from: string; to: string; note: string }[];
  sourceModel?: string;
}

export interface RepositorySource {
  id: string;
  name: string;
  provider: 'GitHub' | 'GitLab' | 'Bitbucket' | 'ZIP Upload';
  branch: string;
  defaultVisibility: string;
  fileCount: number;
  commitCount: number;
  lastScanAt: string;
  monitoringEnabled: boolean;
  files: RepositoryFile[];
  commits: GitCommitRecord[];
  /** Only for repositories connected on the Integrations page. */
  source?: {
    connectorId: string;
    path: string;
    commit: string;
    checkedAt: string;
    /** Why the latest check did not work. */
    problem?: string;
  };
}

export interface RepositoryFile {
  path: string;
  language: string;
  lines: number;
  content: string;
  sensitive: boolean;
}

export interface GitCommitRecord {
  hash: string;
  author: string;
  date: string;
  message: string;
  filesChanged: string[];
  removedSecretSummary?: string;
}

export interface ConnectorItem {
  id: string;
  /** Repositories to scan, a service to check, or a place to send alerts. */
  kind: 'code' | 'service' | 'alerts';
  name: string;
  category: 'Development' | 'Cloud' | 'Databases' | 'Communication' | 'Infrastructure' | 'Documents and Storage';
  status: 'connected' | 'available';
  monitoring: boolean;
  permissions: string[];
  description: string;
  /** What is covered, such as "Account 1234". */
  dataSources: string;
  /** What to type to add one, such as "image:tag". Empty when nothing needs to be typed. */
  target: string;
  /** The names added so far. */
  targets: string[];
  /** Names that still have to be filled in in the .env file. */
  missing: string[];
  checkedAt?: string;
  /** Why the latest check did not work. */
  problem?: string;
  /** Parts that could not be checked. */
  skipped?: string[];
  issues?: number;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  actorType: 'administrator' | 'ai_employee' | 'system';
  action: string;
  target: string;
  outcome: 'allowed' | 'approved' | 'rejected' | 'escalated' | 'masked';
  detail: string;
}

export interface WorkspaceState {
  employees: AIEmployee[];
  findings: SecurityFinding[];
  remediations: RemediationItem[];
  investigations: SecurityInvestigation[];
  repositories: RepositorySource[];
  connectors: ConnectorItem[];
  auditLogs: AuditLogEntry[];
  commandHistory: CommandMessage[];
  activeInvestigationId: string | null;
}

export interface StudioAgentDraft {
  name: string;
  designation: string;
  department: DepartmentName;
  profile: string;
  responsibilities: string[];
  skills: string[];
  tools: string[];
  permissions: string[];
  reportingTo: string;
  schedule: string;
  escalationRule: string;
  instructions: string;
}

export interface ScanAnalysisResult {
  repositoryName: string;
  branch: string;
  scannedFiles: number;
  scannedLines: number;
  durationMs: number;
  findings: SecurityFinding[];
  remediations: RemediationItem[];
  truePositives: number;
  falsePositives: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  executedAt: string;
}
