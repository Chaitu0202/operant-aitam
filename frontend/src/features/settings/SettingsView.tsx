import type React from 'react';
import { Moon, Sun } from 'lucide-react';
import { NetraLogo } from '../../components/NetraLogo';

export const SettingsView: React.FC<{
  darkTheme: boolean;
  onToggleTheme: () => void;
}> = ({ darkTheme, onToggleTheme }) => (
  <div className="space-y-8 pb-10">
    <div className="border-b border-line pb-5">
      <h1 className="page-title">
        Settings
      </h1>
      <p className="text-xs text-ink-2 mt-1">
        Appearance, safety defaults and brand assets.
      </p>
    </div>

    {/* Theme toggle */}
    <section className="bg-surface border border-line rounded-lg p-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="font-display text-base font-semibold text-ink">Theme</h2>
        <p className="text-xs text-ink-2 mt-0.5">
          Choose light or dark.
        </p>
      </div>
      <button
        type="button"
        onClick={onToggleTheme}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-medium border border-line text-ink hover:bg-sunken cursor-pointer"
      >
        {darkTheme ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        <span>{darkTheme ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
      </button>
    </section>

    {/* Official Brand Identity Sheet */}
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-base font-semibold text-ink">
          Logo
        </h2>
        <p className="text-xs text-ink-2 mt-0.5">
          Versions for light and dark backgrounds.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg bg-white border border-line p-8 flex flex-col items-center justify-center gap-4">
          <NetraLogo variant="primary" theme="light" size="md" />
          <span className="text-2xs text-[#5b5e61]">Light background</span>
        </div>
        <div className="rounded-lg bg-[#161518] border border-line p-8 flex flex-col items-center justify-center gap-4">
          <NetraLogo variant="primary" theme="dark" size="md" />
          <span className="text-2xs text-[#b4b7ba]">Dark background</span>
        </div>
        <div className="rounded-lg bg-white border border-line p-8 flex flex-col items-center justify-center gap-4">
          <NetraLogo variant="symbol" theme="light" size="lg" />
          <span className="text-2xs text-[#5b5e61]">Symbol</span>
        </div>
        <div className="rounded-lg bg-[#161518] border border-line p-8 flex flex-col items-center justify-center gap-4">
          <NetraLogo variant="icon" theme="dark" size="lg" />
          <span className="text-2xs text-[#b4b7ba]">App icon</span>
        </div>
      </div>
    </section>

    <section className="bg-surface border border-line rounded-lg p-6">
      <h2 className="font-display text-base font-semibold text-ink">Workspace</h2>
      <p className="mt-1 text-xs text-ink-2">Meridian Commerce is a demo workspace. Its people, history and connected services are sample data. Scans, uploads and AI answers are live.</p>
    </section>

    {/* Security Guardrails */}
    <section className="bg-surface border border-line rounded-lg p-6 space-y-3">
      <h2 className="font-display text-base font-semibold text-ink">Safety</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-ink-2">
        <div className="border border-line rounded-md p-4">
          <p className="font-medium text-ink">Keys stay hidden</p>
          <p className="mt-1">Detected keys are hidden on screen, in the audit log and in anything sent to AI.</p>
        </div>
        <div className="border border-line rounded-md p-4">
          <p className="font-medium text-ink">You approve every fix</p>
          <p className="mt-1">Fixes wait until an administrator approves or rejects them.</p>
        </div>
        <div className="border border-line rounded-md p-4">
          <p className="font-medium text-ink">Limited access</p>
          <p className="mt-1">New AI employees never get full or admin access.</p>
        </div>
        <div className="border border-line rounded-md p-4">
          <p className="font-medium text-ink">Uploads stay in memory</p>
          <p className="mt-1">Uploaded files are checked in memory and cleared when NETRA restarts.</p>
        </div>
      </div>
    </section>
  </div>
);
