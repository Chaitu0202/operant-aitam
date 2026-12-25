import type React from 'react';
import { X } from 'lucide-react';
import { NetraLogo } from '../components/NetraLogo';
import type { NavigationSection } from '../types/netra';
import { NAV } from './navigation';

interface SidebarProps {
  section: NavigationSection;
  /** Only matters on small screens, where the menu slides in. */
  open: boolean;
  waitingFixes: number;
  onNavigate: (section: NavigationSection) => void;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ section, open, waitingFixes, onNavigate, onClose }) => (
  <>
    {open && <div className="fixed inset-0 z-40 bg-black/45 lg:hidden" onClick={onClose} />}

    <aside
      className={`fixed inset-y-0 left-0 z-50 w-64 lg:w-(--sidebar) shrink-0 flex flex-col bg-surface border-r border-line transition-transform duration-200 lg:visible lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen ${
        open ? 'translate-x-0' : 'invisible -translate-x-full'
      }`}
    >
      <div className="h-14 px-5 flex items-center justify-between shrink-0">
        <button type="button" onClick={() => onNavigate('overview')} className="cursor-pointer" aria-label="NETRA home">
          <NetraLogo variant="primary" size="sm" />
        </button>
        <button type="button" onClick={onClose} className="icon-btn lg:hidden" aria-label="Close menu">
          <X className="size-5" />
        </button>
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-2 space-y-5">
        {NAV.map((group, i) => (
          <div key={group.label ?? i} className="space-y-0.5">
            {group.label && <p className="px-3 pb-1 text-2xs font-medium text-muted">{group.label}</p>}
            {group.items.map(({ id, label, icon: Icon }) => {
              const active = section === id || (id === 'workforce' && section === 'studio');
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onNavigate(id)}
                  className={`w-full flex items-center gap-3 h-10 lg:h-9 px-3 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                    active ? 'bg-accent/12 text-accent' : 'text-ink-2 hover:bg-sunken hover:text-ink'
                  }`}
                >
                  <Icon className="size-[18px] shrink-0" />
                  <span className="flex-1 text-left truncate">{label}</span>
                  {id === 'remediation' && waitingFixes > 0 && (
                    <span className="tag tag-warn tabular-nums" aria-label={`${waitingFixes} waiting`}>{waitingFixes}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>
    </aside>
  </>
);
