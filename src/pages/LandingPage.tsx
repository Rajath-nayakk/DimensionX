import React from 'react';
import { Link } from 'react-router-dom';
import {
  Ruler,
  ShieldCheck,
  Smartphone,
  Layers,
  ScanLine,
  Hammer,
  UserCheck,
  Box,
  Compass,
  Download,
  ArrowRight,
  HelpCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAppContext } from '../app/AppContext';
import { CapabilitySummaryCard } from '../components/CapabilitySummaryCard';

const FEATURES = [
  {
    icon: Ruler,
    title: 'WebXR Spatial Ruler',
    desc: 'Capture real-world 3D coordinates via WebXR Hit-Test, Anchors, and multi-frame median stabilization.',
    to: '/measure?tool=ar-ruler',
  },
  {
    icon: ScanLine,
    title: 'Universal Reference Fallback',
    desc: 'No WebXR? Calibrate any photo with A4 paper or a blank ID-1 card using planar homography.',
    to: '/measure?tool=ar-ruler',
  },
  {
    icon: UserCheck,
    title: 'Human Height Assistant',
    desc: 'On-device pose detection paired with a verified vertical reference to estimate standing height.',
    to: '/tools?tab=human-height',
  },
  {
    icon: Layers,
    title: 'Guided Room Planner',
    desc: 'Mark room corners, doors, and windows to generate scaled 2D floor plans in SVG, PNG, or PDF.',
    to: '/tools?tab=room-scanner',
  },
  {
    icon: Box,
    title: 'Smart Fit Checker',
    desc: 'Verify whether appliances or furniture clear doorways and fit allocated room spaces.',
    to: '/tools?tab=fit-checker',
  },
  {
    icon: Hammer,
    title: 'Construction Estimators',
    desc: 'Calculate tile counts, paint litres, flooring packs, and wallpaper rolls in INR or global currencies.',
    to: '/tools?tab=construction',
  },
  {
    icon: Compass,
    title: 'Digital Spirit Level',
    desc: 'Inertial pitch/roll bubble level with zero calibration and optional haptic level alert.',
    to: '/tools?tab=level',
  },
  {
    icon: ShieldCheck,
    title: 'Local-First & Open Source',
    desc: 'Measurements and photos stay in your browser IndexedDB. No login, ads, or subscriptions.',
    to: '/history',
  },
];

const FAQS = [
  {
    q: 'Does DimensionX require creating an account or paying a fee?',
    a: 'No. DimensionX is completely free, open-source (MIT), ad-free, and usable immediately without registration.',
  },
  {
    q: 'How accurate are WebXR and Reference measurements?',
    a: 'Accuracy depends on lighting, surface texture, camera calibration, and tracking stability. Always verify precision-critical engineering, construction, or medical measurements with a physical tape measure.',
  },
  {
    q: 'What if my browser or phone does not support WebXR AR?',
    a: 'DimensionX automatically detects your device capabilities and provides Mode C (Universal Reference Measurement) using A4 paper, a blank card, or a ruler.',
  },
  {
    q: 'Are my camera images uploaded to a server?',
    a: 'Never. All camera frames, pose landmarks, and computer-vision homography computations run locally in your browser.',
  },
];

export const LandingPage: React.FC = () => {
  const {
    capabilities,
    selectedMode,
    setSelectedMode,
    refreshCapabilities,
    canInstallPwa,
    triggerPwaInstall,
  } = useAppContext();

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="grid gap-8 lg:grid-cols-12 items-center pt-2">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="lg:col-span-7 space-y-5"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-600 dark:text-cyan-300">
            <Smartphone className="h-3.5 w-3.5" />
            Reality. Measured. — Public Beta (WebXR &amp; Computer Vision)
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-tight">
            Measure anything. Anywhere.{' '}
            <span className="text-cyan-500 dark:text-cyan-400">For everyone.</span>
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl">
            DimensionX is a free, privacy-first spatial intelligence platform directly in your
            mobile browser. Measure real-world lengths, heights, areas, rooms, and renovation
            materials with zero apps to install from a store.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/measure"
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-6 py-3.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 transition-colors"
            >
              Start Measuring
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/tools"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-3.5 text-sm font-medium hover:border-cyan-500 transition-colors"
            >
              Open Spatial Tools
            </Link>
            {canInstallPwa && (
              <button
                type="button"
                onClick={() => void triggerPwaInstall()}
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-3.5 text-sm font-medium text-cyan-600 dark:text-cyan-300"
              >
                <Download className="h-4 w-4" />
                Install App
              </button>
            )}
          </div>
        </motion.div>

        {/* Lightweight Precision Spatial Diagram */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-5 text-slate-100 space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-mono-tabular">SPATIAL COORDINATE FRAME</span>
              <span className="text-emerald-400">Local Processing</span>
            </div>
            <svg
              viewBox="0 0 360 220"
              className="w-full h-48 rounded-xl bg-[#070b12] border border-slate-800/80"
              role="img"
              aria-label="3D spatial coordinate measurement diagram"
            >
              <defs>
                <pattern id="dxGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                  <path
                    d="M 24 0 L 0 0 0 24"
                    fill="none"
                    stroke="rgba(148,163,184,0.12)"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>
              <rect width="360" height="220" fill="url(#dxGrid)" />
              <polygon
                points="70,155 180,185 290,135 180,105"
                fill="rgba(34,211,238,0.10)"
                stroke="#22d3ee"
                strokeWidth="1.5"
              />
              <line x1="90" y1="150" x2="265" y2="132" stroke="#38bdf8" strokeWidth="2.5" />
              <circle cx="90" cy="150" r="5" fill="#22d3ee" />
              <circle cx="265" cy="132" r="5" fill="#10b981" />
              <line
                x1="265"
                y1="132"
                x2="265"
                y2="60"
                stroke="#10b981"
                strokeWidth="2"
                strokeDasharray="4 3"
              />
              <circle cx="265" cy="60" r="4.5" fill="#10b981" />
              <text x="155" y="128" fill="#e2e8f0" fontSize="11" fontFamily="monospace">
                d = √(Δx² + Δy² + Δz²)
              </text>
              <text x="273" y="96" fill="#34d399" fontSize="11" fontFamily="monospace">
                Δy (height)
              </text>
            </svg>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-lg bg-slate-900 p-2 border border-slate-800">
                <div className="text-slate-400">Mode A</div>
                <div className="font-semibold text-cyan-300">WebXR + Depth</div>
              </div>
              <div className="rounded-lg bg-slate-900 p-2 border border-slate-800">
                <div className="text-slate-400">Mode B</div>
                <div className="font-semibold text-cyan-300">Hit-Test AR</div>
              </div>
              <div className="rounded-lg bg-slate-900 p-2 border border-slate-800">
                <div className="text-slate-400">Mode C</div>
                <div className="font-semibold text-emerald-300">Ref Homography</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Device Compatibility Checker */}
      <section aria-labelledby="compat-heading">
        <h2 id="compat-heading" className="sr-only">
          Device Compatibility Checker
        </h2>
        <CapabilitySummaryCard
          capabilities={capabilities}
          selectedMode={selectedMode}
          onSelectMode={setSelectedMode}
          onRefresh={() => void refreshCapabilities()}
        />
      </section>

      {/* Feature Grid */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-xl font-semibold">Spatial Measurement & Planning Suite</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Every tool computes real geometry locally and lets you export clean reports.
            </p>
          </div>
          <Link to="/tools" className="text-xs font-medium text-cyan-500 hover:underline">
            Explore all tools →
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <Link
                key={f.title}
                to={f.to}
                className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 hover:border-cyan-500/60 transition-colors flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-500">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-semibold group-hover:text-cyan-400 transition-colors">
                    {f.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {f.desc}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-6 space-y-4">
        <h2 className="text-lg font-semibold">How DimensionX Works</h2>
        <div className="grid gap-4 md:grid-cols-3 text-sm">
          <div className="space-y-1">
            <div className="text-xs font-mono-tabular text-cyan-500">01 · DETECT CAPABILITIES</div>
            <p className="font-medium">Automatic Mode Selection</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              DimensionX checks HTTPS, WebXR immersive-ar, hit-testing, and depth sensors at
              runtime—selecting AR or calibrated reference mode automatically.
            </p>
          </div>
          <div className="space-y-1">
            <div className="text-xs font-mono-tabular text-cyan-500">02 · STABILIZE POINTS</div>
            <p className="font-medium">Multi-Frame Noise Reduction</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              In AR, multi-frame median filtering and MAD outlier rejection stabilize endpoints while
              monitoring real device velocity.
            </p>
          </div>
          <div className="space-y-1">
            <div className="text-xs font-mono-tabular text-cyan-500">03 · SAVE & EXPORT</div>
            <p className="font-medium">Local History & Reports</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Store measurements in IndexedDB and export PDF, PNG, CSV, or JSON reports without
              ever sending dimensions to the cloud.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ & Privacy Highlight */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-6 space-y-3">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-cyan-400" /> Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {FAQS.map((item) => (
              <div key={item.q} className="border-b border-slate-200 dark:border-slate-800 pb-3 last:border-0 last:pb-0">
                <h3 className="text-sm font-medium">{item.q}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{item.a}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-400" /> Privacy & Honest Accuracy
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              DimensionX processes camera feeds, pose landmarks, and measurements locally. We
              collect only minimal, non-identifying anonymous usage events (which you can disable in{' '}
              <Link to="/settings" className="text-cyan-400 underline">
                Settings
              </Link>
              ) and never record images, object dimensions, or precise locations.
            </p>
            <p className="text-xs text-amber-600 dark:text-amber-300/90 leading-relaxed">
              Notice: Browser AR and planar reference modes are intended for general measurement
              assistance only—not certified surveying, structural engineering, or medical use.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <Link to="/privacy" className="text-cyan-400 hover:underline">
              Privacy Policy
            </Link>
            <Link to="/compatibility" className="text-cyan-400 hover:underline">
              Browser Compatibility Matrix
            </Link>
            <Link to="/help" className="text-cyan-400 hover:underline">
              Report Issue / Feedback
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
