import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Plus, Undo2, RotateCcw, Save, X, AlertCircle } from 'lucide-react';
import { WebXRMeasurementEngine, type WebXRStateSnapshot } from '../../engines/webxr/WebXRMeasurementEngine';
import type { LengthUnit, MeasurementMode, Point3D, ToolCategory } from '../../types/measurement';
import {
  analyzePolygon3D,
  angleThreePoints3D,
  euclideanDistance3D,
  horizontalDistance3D,
  verticalHeight3D,
} from '../../engines/geometry/spatialMath';
import { formatArea, formatLength } from '../../engines/geometry/units';
import { TrackingBadge } from '../../components/TrackingBadge';
import { UnitSelector } from '../../components/UnitSelector';
import { saveMeasurementRecord } from '../../database/db';
import { analyticsClient } from '../../services/analyticsClient';

interface WebXRMeasurementViewProps {
  mode: Exclude<MeasurementMode, 'reference'>;
  tool: ToolCategory;
  unit: LengthUnit;
  calibrationFactor: number;
  onChangeUnit: (u: LengthUnit) => void;
  onExit: () => void;
  onSaved: (message: string) => void;
}

export const WebXRMeasurementView: React.FC<WebXRMeasurementViewProps> = ({
  mode,
  tool,
  unit,
  calibrationFactor,
  onChangeUnit,
  onExit,
  onSaved,
}) => {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WebXRMeasurementEngine | null>(null);

  const [snapshot, setSnapshot] = useState<WebXRStateSnapshot>({
    sessionActive: false,
    trackingState: 'initializing',
    hasHitSurface: false,
    reticlePoint: null,
    liveDistanceMeters: null,
    sampleSpreadMeters: 0,
    sampleCount: 0,
    depthSensingActive: false,
    anchorSupported: false,
    stabilityScore: 1,
  });

  const [points, setPoints] = useState<Point3D[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    return () => {
      void engineRef.current?.stopSession();
    };
  }, []);

  const startAR = async (): Promise<void> => {
    if (!overlayRef.current) return;
    setStarting(true);
    setErrorMsg(null);
    const engine = new WebXRMeasurementEngine({
      onStateChange: (next) => setSnapshot(next),
      onSessionEnded: () => {
        setSnapshot((prev) => ({ ...prev, sessionActive: false, trackingState: 'unavailable' }));
      },
      onError: (msg) => setErrorMsg(msg),
    });
    engineRef.current = engine;

    try {
      await engine.startSession(overlayRef.current, mode === 'advanced-ar');
      void analyticsClient.track('ar_session_started', { tool, mode });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start WebXR immersive-ar session.';
      setErrorMsg(msg);
      void analyticsClient.track('ar_session_failed', { tool, mode, errorCode: 'ar_init_failed' });
    } finally {
      setStarting(false);
    }
  };

  const handleAddPoint = (): void => {
    if (!engineRef.current) return;
    if (
      snapshot.trackingState === 'unstable-tracking' ||
      snapshot.trackingState === 'move-device-slowly'
    ) {
      setErrorMsg('Hold the smartphone steadier before placing a point.');
      return;
    }
    const pt = engineRef.current.capturePoint();
    if (!pt) {
      setErrorMsg('Point the reticle at a textured physical surface first.');
      return;
    }
    setErrorMsg(null);
    const updated = engineRef.current.getPlacedPoints();
    setPoints(updated);
    if (updated.length === 1) {
      void analyticsClient.track('measurement_started', { tool, mode });
    }
  };

  const handleUndo = (): void => {
    engineRef.current?.undoLastPoint();
    setPoints(engineRef.current?.getPlacedPoints() ?? []);
  };

  const handleReset = (): void => {
    engineRef.current?.resetPoints();
    setPoints([]);
  };

  // Compute primary metric according to selected tool
  let primaryDisplay = '—';
  let primaryMeters = 0;
  let areaSqMeters: number | undefined;
  let angleDegrees: number | undefined;

  if (points.length >= 2) {
    const pA = points[points.length - 2]!;
    const pB = points[points.length - 1]!;
    if (tool === 'height' || tool === 'human-height') {
      primaryMeters = verticalHeight3D(pA, pB) * calibrationFactor;
      primaryDisplay = formatLength(primaryMeters, unit);
    } else if (tool === 'width') {
      primaryMeters = horizontalDistance3D(pA, pB) * calibrationFactor;
      primaryDisplay = formatLength(primaryMeters, unit);
    } else if (tool === 'angle' && points.length >= 3) {
      const a = points[points.length - 3]!;
      const b = points[points.length - 2]!;
      const c = points[points.length - 1]!;
      const res = angleThreePoints3D(a, b, c);
      angleDegrees = res.interiorDegrees;
      primaryMeters = euclideanDistance3D(a, c) * calibrationFactor;
      primaryDisplay = `${res.interiorDegrees.toFixed(1)}° (ext ${res.exteriorDegrees.toFixed(1)}°)`;
    } else if (tool === 'area' && points.length >= 3) {
      const poly = analyzePolygon3D(points);
      areaSqMeters = poly.areaSqMeters * calibrationFactor * calibrationFactor;
      primaryMeters = poly.perimeterMeters * calibrationFactor;
      primaryDisplay = formatArea(areaSqMeters, unit);
    } else {
      primaryMeters = euclideanDistance3D(pA, pB) * calibrationFactor;
      primaryDisplay = formatLength(primaryMeters, unit);
    }
  }

  const handleSave = async (): Promise<void> => {
    if (points.length < 2) return;
    await saveMeasurementRecord({
      name: `${tool.toUpperCase()} AR Measurement`,
      projectId: 'default-workspace',
      projectName: 'General Measurements',
      tool,
      mode,
      primaryValueMeters: primaryMeters,
      areaSqMeters,
      angleDegrees,
      unit,
      notes: `${points.length} 3D world-space points captured via ${mode}.`,
      quality: {
        state: snapshot.trackingState,
        sampleCount: snapshot.sampleCount,
        spreadMeters: snapshot.sampleSpreadMeters,
        poseStabilityScore: snapshot.stabilityScore,
        depthAssisted: snapshot.depthSensingActive,
        anchorBacked: snapshot.anchorSupported,
        calibrationFactor,
        warnings: [],
      },
    });
    void analyticsClient.track('measurement_completed', { tool, mode });
    onSaved('Saved WebXR spatial measurement to local history.');
  };

  return (
    <div
      ref={overlayRef}
      className="relative rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 min-h-[70dvh] flex flex-col justify-between overflow-hidden"
    >
      {/* Top HUD */}
      <div className="p-4 flex flex-wrap items-center justify-between gap-2 bg-slate-950/75 backdrop-blur-sm z-10">
        <div className="flex items-center gap-2">
          <TrackingBadge
            state={snapshot.sessionActive ? snapshot.trackingState : 'initializing'}
            detail={
              snapshot.sampleCount > 0
                ? `${snapshot.sampleCount} samples · ±${(snapshot.sampleSpreadMeters * 1000).toFixed(1)}mm`
                : undefined
            }
          />
          {snapshot.depthSensingActive && (
            <span className="rounded-full bg-cyan-500/20 border border-cyan-500/40 px-2.5 py-0.5 text-[11px] font-medium text-cyan-300">
              Depth Active
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <UnitSelector value={unit} onChange={onChangeUnit} compact />
          <button
            type="button"
            onClick={() => {
              void engineRef.current?.stopSession();
              onExit();
            }}
            aria-label="Exit WebXR session"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Center Reticle & Live Readout */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-6 text-center pointer-events-none">
        {!snapshot.sessionActive ? (
          <div className="pointer-events-auto max-w-md space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
            <Crosshair className="h-10 w-10 text-cyan-400 mx-auto" />
            <h2 className="text-lg font-semibold">
              {mode === 'advanced-ar' ? 'Start Advanced AR Session' : 'Start Standard AR Session'}
            </h2>
            <p className="text-sm text-slate-400">
              Move your smartphone slowly over well-lit, textured surfaces so WebXR can establish
              spatial hit-testing.
            </p>
            {errorMsg && (
              <div className="flex items-start gap-2 rounded-lg bg-rose-500/10 border border-rose-500/30 p-3 text-left text-xs text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
            <button
              type="button"
              disabled={starting}
              onClick={() => void startAR()}
              className="w-full rounded-xl bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {starting ? 'Starting WebXR Camera…' : 'Launch Immersive AR'}
            </button>
          </div>
        ) : (
          <>
            <div className="relative flex items-center justify-center">
              <div className="h-14 w-14 rounded-full border-2 border-cyan-400/80 flex items-center justify-center">
                <div className="h-2 w-2 rounded-full bg-cyan-400" />
              </div>
            </div>
            <div className="mt-4 rounded-xl bg-slate-950/80 border border-slate-800 px-4 py-2">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                {points.length < 2 ? 'Live Preview' : 'Measured Result'}
              </div>
              <div className="text-2xl font-bold font-mono-tabular text-cyan-300">
                {snapshot.liveDistanceMeters !== null && points.length >= 1
                  ? `${formatLength(snapshot.liveDistanceMeters * calibrationFactor, unit)} (live)`
                  : primaryDisplay}
              </div>
              {points.length >= 2 && (
                <div className="text-xs text-slate-300 mt-0.5 font-mono-tabular">
                  Confirmed: {primaryDisplay} · {points.length} pts
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Bottom Controls */}
      {snapshot.sessionActive && (
        <div className="p-4 bg-slate-950/85 backdrop-blur-sm border-t border-slate-800/80 space-y-3 pb-safe">
          {errorMsg && (
            <div className="rounded-lg bg-amber-500/15 border border-amber-500/40 px-3 py-2 text-xs text-amber-200">
              {errorMsg}
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={points.length === 0}
              className="inline-flex h-12 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-sm font-medium disabled:opacity-40"
            >
              <Undo2 className="h-4 w-4" />
              Undo
            </button>

            <button
              type="button"
              onClick={handleAddPoint}
              className="flex-1 h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 active:scale-[0.99]"
            >
              <Plus className="h-5 w-5" />
              Add Point
            </button>

            <button
              type="button"
              onClick={handleReset}
              disabled={points.length === 0}
              aria-label="Reset points"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-sm font-medium disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={points.length < 2}
              className="inline-flex h-12 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-slate-950 disabled:opacity-40"
            >
              <Save className="h-4 w-4" />
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
