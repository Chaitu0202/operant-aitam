import type React from 'react';
import { Menu, Moon, Phone, Play, Sun } from 'lucide-react';

interface TopBarProps {
  title: string;
  ready: boolean;
  scanning: boolean;
  talking: boolean;
  darkTheme: boolean;
  onOpenMenu: () => void;
  onTalk: () => void;
  onScan: () => void;
  onToggleTheme: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  title, ready, scanning, talking, darkTheme, onOpenMenu, onTalk, onScan, onToggleTheme,
}) => (
  <header className="sticky top-0 z-20 h-14 bg-canvas border-b border-line px-3 sm:px-6 flex items-center justify-between gap-3">
    <div className="flex items-center gap-2 min-w-0">
      <button type="button" onClick={onOpenMenu} className="icon-btn lg:hidden" aria-label="Open menu">
        <Menu className="size-5" />
      </button>
      <p className="font-display text-[15px] font-semibold truncate">{title}</p>
    </div>
    <div className="flex items-center gap-2 shrink-0">
      <button type="button" onClick={onTalk} disabled={!ready || talking} aria-label="Talk to NETRA" className="btn btn-primary max-sm:w-10 max-sm:px-0">
        <Phone className="size-4" />
        <span className="max-sm:hidden">Talk</span>
      </button>
      <button
        type="button"
        onClick={onScan}
        disabled={scanning || !ready}
        className="btn btn-quiet"
      >
        <Play className="size-4 text-accent" />
        {scanning ? 'Scanning…' : 'Run scan'}
      </button>
      <button
        type="button"
        onClick={onToggleTheme}
        className="icon-btn"
        aria-label={darkTheme ? 'Use light theme' : 'Use dark theme'}
      >
        {darkTheme ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
      </button>
    </div>
  </header>
);
