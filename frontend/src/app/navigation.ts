import type React from 'react';
import {
  Activity, BarChart3, Building2, FileSearch, FolderGit2, Home, KeyRound, MessageSquare, Plug, ScrollText, Settings,
  ShieldAlert, Users, Wrench,
} from 'lucide-react';
import type { NavigationSection } from '../types/netra';

type NavItem = { id: NavigationSection; label: string; icon: React.ComponentType<{ className?: string }> };

export const NAV: { label?: string; items: NavItem[] }[] = [
  {
    items: [
      { id: 'overview', label: 'Home', icon: Home },
      { id: 'office', label: 'Office', icon: Building2 },
      { id: 'workforce', label: 'Team', icon: Users },
      { id: 'command', label: 'Chat', icon: MessageSquare },
    ],
  },
  {
    label: 'Security',
    items: [
      { id: 'remediation', label: 'Fixes', icon: Wrench },
      { id: 'secrets', label: 'Secrets', icon: KeyRound },
      { id: 'risk', label: 'Risk', icon: ShieldAlert },
      { id: 'investigations', label: 'Investigations', icon: FileSearch },
      { id: 'repositories', label: 'Repositories', icon: FolderGit2 },
      { id: 'monitoring', label: 'Monitoring', icon: Activity },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { id: 'connectors', label: 'Integrations', icon: Plug },
      { id: 'reports', label: 'Reports', icon: BarChart3 },
      { id: 'audit', label: 'Audit log', icon: ScrollText },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const TITLES = Object.fromEntries([
  ...NAV.flatMap((g) => g.items.map((i) => [i.id, i.label])),
  ['studio', 'New AI employee'],
]) as Record<NavigationSection, string>;
