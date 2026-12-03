import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Info, FileWarning, MessageSquare, CheckCircle2 } from 'lucide-react';
import { useAppContext } from '../app/AppContext';
import { CapabilitySummaryCard } from '../components/CapabilitySummaryCard';

export const PrivacyPage: React.FC = () => (
  <article className="max-w-3xl space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
      <ShieldCheck className="h-6 w-6 text-emerald-400" /> Privacy Policy & Data Transparency
    </h1>
    <p>
      DimensionX is designed as a privacy-first spatial measurement utility. Camera streams, WebXR
      spatial coordinates, pose landmarks, and saved measurements are processed locally in your
      browser.
    </p>
    <section className="space-y-2">
      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
        1. Why Camera Permission Is Requested
      </h2>
      <p>
        Camera access is used solely to render live video or WebXR AR hit-testing frames so you can
        place measurement points on physical surfaces or capture a reference-object photo. Camera
        frames are never uploaded to any server.
      </p>
    </section>
    <section className="space-y-2">
      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
        2. Local-First Storage & Photo Handling
      </h2>
      <p>
        Saved measurements, notes, room plans, and calibrations are stored in your device&apos;s
        browser IndexedDB. Photographs are only stored locally when you explicitly opt in while
        saving a reference measurement. You can delete individual items or wipe all local data in{' '}
        <Link to="/settings" className="text-cyan-400 underline">
          Settings
        </Link>
        .
      </p>
    </section>
    <section className="space-y-2">
      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
        3. Anonymous Usage Analytics
      </h2>
      <p>
        To understand how many people use DimensionX and which tools or browsers need improvement,
        DimensionX records lightweight anonymous usage events (such as page views, tool opens,
        measurement completions/failures, coarse browser family, and a randomly generated first-party
        browser identifier). We do not use canvas/sensor fingerprinting, and we never collect
        measured dimensions, camera images, personal notes, precise GPS coordinates, or raw
        persistent IP addresses.
      </p>
      <p>
        You may opt out at any time in{' '}
        <Link to="/settings" className="text-cyan-400 underline">
          Settings
        </Link>
        . Opting out deletes your anonymous browser ID and disables event transmission. Note that
        ad-blockers, offline sessions, or cleared browser storage may result in undercounting or
        duplicate unique-browser estimates.
      </p>
    </section>
  </article>
);

export const TermsPage: React.FC = () => (
  <article className="max-w-3xl space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
      <FileWarning className="h-6 w-6 text-amber-400" /> Terms & Measurement Disclaimer
    </h1>
    <p>
      DimensionX is provided free of charge under the MIT License for general measurement assistance
      and planning.
    </p>
    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-amber-800 dark:text-amber-200">
      <strong>Important Precision Warning:</strong> DimensionX is NOT a certified surveying,
      architectural, medical, clinical, legal, or safety-critical measuring instrument. Camera
      optics, surface texture, lighting, perspective skew, and browser WebXR tracking drift all
      introduce measurement uncertainty. Always verify precision-sensitive dimensions independently
      with calibrated physical instruments.
    </div>
  </article>
);

export const AboutPage: React.FC = () => (
  <article className="max-w-3xl space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
      <Info className="h-6 w-6 text-cyan-400" /> About DimensionX
    </h1>
    <p>
      <strong>DimensionX — Reality. Measured.</strong> is an open-source, browser-based spatial
      intelligence platform engineered for Android smartphones and modern desktop/mobile browsers.
    </p>
    <p>
      It pairs the W3C WebXR Device API (Hit-Test, Anchors, and Depth Sensing when supported) with
      a zero-bloat local computer-vision fallback (Sobel boundary detection and 4-point planar
      homography) so everyone can measure physical objects without paid apps or sign-ups.
    </p>
  </article>
);

export const CompatibilityPage: React.FC = () => {
  const { capabilities, selectedMode, setSelectedMode, refreshCapabilities } = useAppContext();
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Device & Browser Compatibility</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Live runtime capability inspection for your current browser and hardware.
        </p>
      </div>
      <CapabilitySummaryCard
        capabilities={capabilities}
        selectedMode={selectedMode}
        onSelectMode={setSelectedMode}
        onRefresh={() => void refreshCapabilities()}
      />
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="p-3">Browser / Platform</th>
              <th className="p-3">WebXR AR (Mode A/B)</th>
              <th className="p-3">Reference CV (Mode C)</th>
              <th className="p-3">Digital Level & Calculators</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            <tr>
              <td className="p-3 font-medium">Android Chrome / Edge (ARCore)</td>
              <td className="p-3 text-emerald-400">Supported (device dependent)</td>
              <td className="p-3 text-emerald-400">Supported</td>
              <td className="p-3 text-emerald-400">Supported</td>
            </tr>
            <tr>
              <td className="p-3 font-medium">Android Brave / Samsung Internet</td>
              <td className="p-3 text-amber-400">Runtime detected (verify physical device)</td>
              <td className="p-3 text-emerald-400">Supported</td>
              <td className="p-3 text-emerald-400">Supported</td>
            </tr>
            <tr>
              <td className="p-3 font-medium">Firefox / Desktop Browsers</td>
              <td className="p-3 text-slate-400">Not supported by browser</td>
              <td className="p-3 text-emerald-400">Supported via photo/camera</td>
              <td className="p-3 text-emerald-400">Calculators supported</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const HelpFeedbackPage: React.FC = () => {
  const { capabilities } = useAppContext();
  const [category, setCategory] = useState('incorrect-measurement');
  const [message, setMessage] = useState('');
  const [includeCompat, setIncludeCompat] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setError(null);
    if (message.trim().length < 8) {
      setError('Please describe the issue or suggestion (at least 8 characters).');
      return;
    }
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          message: message.trim(),
          compatibilitySummary: includeCompat
            ? {
                mode: capabilities?.recommendedMode,
                webxr: capabilities?.supportsImmersiveAR,
                depth: capabilities?.supportsDepthSensing,
              }
            : undefined,
        }),
      });
      if (!res.ok) throw new Error('Feedback service unavailable right now.');
      setSubmitted(true);
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send feedback.');
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <MessageSquare className="h-6 w-6 text-cyan-400" /> Help & Feedback
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Report inaccurate readings, browser compatibility quirks, or feature ideas. Camera footage
          and saved measurements are never attached.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 space-y-4"
      >
        <div>
          <label htmlFor="fb-cat" className="block text-xs font-medium text-slate-500 mb-1">
            Report Type
          </label>
          <select
            id="fb-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
          >
            <option value="incorrect-measurement">Incorrect measurement</option>
            <option value="browser-compatibility">Browser compatibility issue</option>
            <option value="camera-problem">Camera / WebXR problem</option>
            <option value="ui-problem">UI / accessibility issue</option>
            <option value="feature-suggestion">Feature suggestion</option>
          </select>
        </div>

        <div>
          <label htmlFor="fb-msg" className="block text-xs font-medium text-slate-500 mb-1">
            Details
          </label>
          <textarea
            id="fb-msg"
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe the surface, lighting, browser, and expected vs observed result…"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-500">
          <input
            type="checkbox"
            checked={includeCompat}
            onChange={(e) => setIncludeCompat(e.target.checked)}
          />
          Include non-sensitive mode/WebXR capability flags to aid debugging
        </label>

        {error && <p className="text-xs text-rose-400">{error}</p>}
        {submitted && (
          <div className="flex items-center gap-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            Thank you! Your feedback has been recorded.
          </div>
        )}

        <button
          type="submit"
          className="rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
        >
          Submit Feedback
        </button>
      </form>
    </div>
  );
};
