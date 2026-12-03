import React from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Ruler,
  Home,
  Wrench,
  History,
  Settings,
  Sun,
  Moon,
  Download,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { UnitSelector } from '../components/UnitSelector';
import { useAppContext } from '../app/AppContext';

export const MainLayout: React.FC = () => {
  const { theme, toggleTheme, unit, setUnit, canInstallPwa, triggerPwaInstall } = useAppContext();

  const navItems = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/measure', label: 'Measure', icon: Ruler },
    { to: '/tools', label: 'Tools', icon: Wrench },
    { to: '/history', label: 'History', icon: History },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 text-slate-900 dark:bg-[#0b0f17] dark:text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800/90 bg-white/90 dark:bg-[#0b0f17]/90 backdrop-blur-md pt-safe">
        <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between gap-3">
          <Link to="/" aria-label="DimensionX Home">
            <Logo size={30} />
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {canInstallPwa && (
              <button
                type="button"
                onClick={() => void triggerPwaInstall()}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                <Download className="h-3.5 w-3.5" />
                Install App
              </button>
            )}
            <UnitSelector value={unit} onChange={setUnit} compact />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6 pb-24 md:pb-10">
        <Outlet />
      </main>

      <footer className="hidden md:block border-t border-slate-200 dark:border-slate-800/80 py-6 text-xs text-slate-500 dark:text-slate-400">
        <div className="mx-auto max-w-6xl px-4 flex flex-wrap items-center justify-between gap-4">
          <p>
            DimensionX — Reality. Measured. Free, open-source spatial measurement utility. Not a
            certified surveying or medical device.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/compatibility" className="hover:text-cyan-400">
              Compatibility
            </Link>
            <Link to="/privacy" className="hover:text-cyan-400">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-cyan-400">
              Terms
            </Link>
            <Link to="/about" className="hover:text-cyan-400">
              About
            </Link>
            <Link to="/help" className="hover:text-cyan-400">
              Help & Feedback
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile thumb-friendly bottom bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0b0f17]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                    isActive
                      ? 'text-cyan-600 dark:text-cyan-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
