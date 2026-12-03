import React, { useEffect, useRef, useState } from 'react';
import { Compass, RotateCcw } from 'lucide-react';

export const DigitalLevelView: React.FC = () => {
  const [supported, setSupported] = useState<boolean>(
    typeof window !== 'undefined' && 'DeviceOrientationEvent' in window,
  );
  const [permissionNeeded, setPermissionNeeded] = useState<boolean>(false);
  const [listening, setListening] = useState<boolean>(false);
  const [beta, setBeta] = useState<number>(0); // front-back tilt (-180..180)
  const [gamma, setGamma] = useState<number>(0); // left-right tilt (-90..90)
  const [zeroBeta, setZeroBeta] = useState<number>(0);
  const [zeroGamma, setZeroGamma] = useState<number>(0);
  const [vibrateOnLevel, setVibrateOnLevel] = useState<boolean>(false);
  const wasLevelRef = useRef(false);

  const relBeta = beta - zeroBeta;
  const relGamma = gamma - zeroGamma;
  const totalInclination = Math.hypot(relBeta, relGamma);
  const isLevel = totalInclination <= 0.6;

  useEffect(() => {
    const DOE = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (DOE && typeof DOE.requestPermission === 'function') {
      setPermissionNeeded(true);
    }
  }, []);

  useEffect(() => {
    if (!listening) return;

    const handler = (e: DeviceOrientationEvent): void => {
      if (e.beta === null && e.gamma === null) {
        setSupported(false);
        return;
      }
      const b = e.beta ?? 0;
      const g = e.gamma ?? 0;
      setBeta(b);
      setGamma(g);
      const tilt = Math.hypot(b - zeroBeta, g - zeroGamma);
      if (tilt <= 0.6 && !wasLevelRef.current && vibrateOnLevel && navigator.vibrate) {
        navigator.vibrate(25);
      }
      wasLevelRef.current = tilt <= 0.6;
    };

    window.addEventListener('deviceorientation', handler);
    return () => window.removeEventListener('deviceorientation', handler);
  }, [listening, zeroBeta, zeroGamma, vibrateOnLevel]);

  const startSensors = async (): Promise<void> => {
    const DOE = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (DOE && typeof DOE.requestPermission === 'function') {
      try {
        const res = await DOE.requestPermission();
        if (res !== 'granted') {
          setSupported(false);
          return;
        }
      } catch {
        setSupported(false);
        return;
      }
    }
    setPermissionNeeded(false);
    setListening(true);
  };

  // Clamp bubble indicator offsets
  const bubbleX = Math.max(-64, Math.min(64, (relGamma / 25) * 64));
  const bubbleY = Math.max(-64, Math.min(64, (relBeta / 25) * 64));

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Compass className="h-4 w-4 text-cyan-400" /> Digital Spirit Level
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real-time inclination & surface level using DeviceOrientation inertial sensors.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs">
            <input
              type="checkbox"
              checked={vibrateOnLevel}
              onChange={(e) => setVibrateOnLevel(e.target.checked)}
            />
            Haptic when level
          </label>
          {!listening ? (
            <button
              type="button"
              onClick={() => void startSensors()}
              className="rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950"
            >
              {permissionNeeded ? 'Grant Sensor Access' : 'Activate Level'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setZeroBeta(beta);
                setZeroGamma(gamma);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Zero / Calibrate
            </button>
          )}
        </div>
      </div>

      {!supported ? (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-300">
          Device orientation sensors are unavailable or blocked on this device/desktop browser. Try
          opening DimensionX on an Android smartphone.
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 items-center">
          {/* 2D Bullseye Bubble */}
          <div className="flex flex-col items-center justify-center">
            <div
              className={`relative h-44 w-44 rounded-full border-2 flex items-center justify-center transition-colors ${
                isLevel && listening
                  ? 'border-emerald-400 bg-emerald-500/10'
                  : 'border-slate-700 bg-slate-950'
              }`}
            >
              <div className="h-12 w-12 rounded-full border border-slate-600/80" />
              <div
                className={`absolute h-7 w-7 rounded-full transition-transform ${
                  isLevel ? 'bg-emerald-400' : 'bg-cyan-400'
                }`}
                style={{ transform: `translate(${bubbleX}px, ${bubbleY}px)` }}
              />
            </div>
            <div className="mt-2 text-xs font-medium text-slate-400">
              {listening ? (isLevel ? 'LEVEL (±0.6°)' : 'Adjust surface tilt') : 'Tap Activate Level'}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
              <div className="text-[11px] text-slate-400">Horizontal (Roll γ)</div>
              <div className="text-xl font-bold font-mono-tabular text-cyan-300">
                {relGamma.toFixed(1)}°
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
              <div className="text-[11px] text-slate-400">Vertical (Pitch β)</div>
              <div className="text-xl font-bold font-mono-tabular text-cyan-300">
                {relBeta.toFixed(1)}°
              </div>
            </div>
            <div className="col-span-2 rounded-xl border border-slate-800 bg-slate-950 p-3">
              <div className="text-[11px] text-slate-400">Combined Inclination</div>
              <div className="text-2xl font-bold font-mono-tabular text-slate-100">
                {totalInclination.toFixed(2)}°
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
