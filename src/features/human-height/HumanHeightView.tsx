import React, { useRef, useState } from 'react';
import { UserCheck, Upload, AlertTriangle, Save, Loader2 } from 'lucide-react';
import { useAppContext } from '../../app/AppContext';
import { formatLength } from '../../engines/geometry/units';
import {
  assessStandingPoseLandmarks,
  estimateHeightFromCalibratedSpan,
} from '../../engines/computer-vision/poseHeight';
import { saveMeasurementRecord } from '../../database/db';
import { analyticsClient } from '../../services/analyticsClient';

export const HumanHeightView: React.FC<{ onSaved?: (msg: string) => void }> = ({ onSaved }) => {
  const { unit, calibrationFactor } = useAppContext();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [imgSize, setImgSize] = useState({ w: 0, h: 0 });
  const [headY, setHeadY] = useState<number | null>(null);
  const [feetY, setFeetY] = useState<number | null>(null);
  const [refTopY, setRefTopY] = useState<number | null>(null);
  const [refBottomY, setRefBottomY] = useState<number | null>(null);
  const [knownRefMeters, setKnownRefMeters] = useState<number>(0.297); // e.g., A4 portrait height 29.7 cm
  const [activeMarker, setActiveMarker] = useState<'head' | 'feet' | 'refTop' | 'refBottom'>('head');
  const [poseStatus, setPoseStatus] = useState<string>(
    'Upload a full-body standing photo with a known vertical reference beside the person (e.g., door frame 2.05m or A4 sheet 0.297m). Photos stay strictly local and are never uploaded.',
  );
  const [warnings, setWarnings] = useState<string[]>([]);
  const [detectingPose, setDetectingPose] = useState(false);

  const drawOverlay = (
    img: HTMLImageElement,
    w: number,
    h: number,
    hy: number | null,
    fy: number | null,
    rty: number | null,
    rby: number | null,
  ): void => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, w, h);

    const drawHLine = (y: number | null, color: string, label: string): void => {
      if (y === null) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(2, w * 0.003);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = `bold ${Math.max(13, Math.round(w * 0.02))}px sans-serif`;
      ctx.fillText(label, 12, Math.max(20, y - 6));
    };

    drawHLine(hy, '#22d3ee', 'Head Crown');
    drawHLine(fy, '#10b981', 'Feet / Floor');
    drawHLine(rty, '#f59e0b', 'Reference Top');
    drawHLine(rby, '#f59e0b', 'Reference Bottom');
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 1000 / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        setImgEl(img);
        setImgSize({ w, h });
        const initHead = Math.round(h * 0.12);
        const initFeet = Math.round(h * 0.88);
        const initRefTop = Math.round(h * 0.55);
        const initRefBot = Math.round(h * 0.85);
        setHeadY(initHead);
        setFeetY(initFeet);
        setRefTopY(initRefTop);
        setRefBottomY(initRefBot);
        setTimeout(() => drawOverlay(img, w, h, initHead, initFeet, initRefTop, initRefBot), 0);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const runOnDevicePoseDetection = async (): Promise<void> => {
    if (!imgEl || !canvasRef.current) return;
    setDetectingPose(true);
    setPoseStatus('Loading on-device MediaPipe Pose Landmarker…');
    try {
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm',
      );
      const landmarker = await vision.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
        },
        runningMode: 'IMAGE',
        numPoses: 1,
      });

      const res = landmarker.detect(canvasRef.current);
      landmarker.close();

      const firstPose = res.landmarks[0];
      if (!firstPose) {
        setPoseStatus('No full standing person detected. Adjust Head & Feet markers manually.');
        return;
      }

      const assessment = assessStandingPoseLandmarks(firstPose);
      if (!assessment) {
        setPoseStatus('Pose landmarks incomplete. Place Head & Feet markers manually.');
        return;
      }

      const nextHead = Math.round(assessment.headTopNorm.y * imgSize.h);
      const nextFeet = Math.round(assessment.feetBaseNorm.y * imgSize.h);
      setHeadY(nextHead);
      setFeetY(nextFeet);
      setWarnings(assessment.postureWarnings);
      setPoseStatus(
        assessment.standingUpright
          ? 'Pose landmarks detected. Verify head/feet lines and set your physical reference.'
          : 'Pose detected with posture warnings—verify endpoints manually.',
      );
      drawOverlay(imgEl, imgSize.w, imgSize.h, nextHead, nextFeet, refTopY, refBottomY);
    } catch {
      setPoseStatus(
        'MediaPipe model could not be loaded (offline or blocked). Use guided manual Head & Feet placement.',
      );
    } finally {
      setDetectingPose(false);
    }
  };

  const handleCanvasTap = (e: React.PointerEvent<HTMLCanvasElement>): void => {
    if (!imgEl || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const y = ((e.clientY - rect.top) / rect.height) * canvasRef.current.height;
    let nh = headY;
    let nf = feetY;
    let nrt = refTopY;
    let nrb = refBottomY;
    if (activeMarker === 'head') {
      nh = y;
      setHeadY(y);
    } else if (activeMarker === 'feet') {
      nf = y;
      setFeetY(y);
    } else if (activeMarker === 'refTop') {
      nrt = y;
      setRefTopY(y);
    } else {
      nrb = y;
      setRefBottomY(y);
    }
    drawOverlay(imgEl, imgSize.w, imgSize.h, nh, nf, nrt, nrb);
  };

  let estimatedHeightMeters: number | null = null;
  if (
    headY !== null &&
    feetY !== null &&
    refTopY !== null &&
    refBottomY !== null &&
    Math.abs(refBottomY - refTopY) > 5 &&
    knownRefMeters > 0
  ) {
    const metersPerPixel = knownRefMeters / Math.abs(refBottomY - refTopY);
    estimatedHeightMeters =
      estimateHeightFromCalibratedSpan(headY, feetY, metersPerPixel) * calibrationFactor;
  }

  const handleSave = async (): Promise<void> => {
    if (estimatedHeightMeters === null) return;
    await saveMeasurementRecord({
      name: 'Estimated Standing Height',
      projectId: 'default-workspace',
      projectName: 'General Measurements',
      tool: 'human-height',
      mode: 'reference',
      primaryValueMeters: estimatedHeightMeters,
      unit,
      notes: `Estimated height (not clinical). Calibrated using ${knownRefMeters.toFixed(3)} m coplanar vertical reference.`,
    });
    void analyticsClient.track('measurement_completed', { tool: 'human-height', mode: 'reference' });
    onSaved?.('Saved height estimate to local history.');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-cyan-400" /> Human Height Assistant (Estimate)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{poseStatus}</p>
          </div>
          <label className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 cursor-pointer hover:bg-cyan-400">
            <Upload className="h-4 w-4" />
            Select Standing Photo
            <input type="file" accept="image/*" className="sr-only" onChange={handlePhotoUpload} />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="ref-height-m" className="block text-xs font-medium text-slate-500 mb-1">
              Known Vertical Reference Height (metres)
            </label>
            <input
              id="ref-height-m"
              type="number"
              step="0.001"
              min="0.05"
              value={knownRefMeters}
              onChange={(e) => setKnownRefMeters(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Example: A4 sheet = 0.297 m, standard door frame = 2.050 m.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-1.5">
            {(['head', 'feet', 'refTop', 'refBottom'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setActiveMarker(m)}
                className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                  activeMarker === m
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-400'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                Tap to set: {m === 'head' ? 'Head' : m === 'feet' ? 'Feet' : m === 'refTop' ? 'Ref Top' : 'Ref Bottom'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {warnings.map((w, i) => (
        <div
          key={i}
          className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-300"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{w}</span>
        </div>
      ))}

      {imgEl && (
        <div className="space-y-3">
          <div className="rounded-xl border border-slate-800 bg-black overflow-hidden">
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasTap}
              className="w-full max-h-[58dvh] object-contain mx-auto block cursor-ns-resize"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-500">
                Estimated Height (Reference-Calibrated)
              </div>
              <div className="text-2xl font-bold font-mono-tabular text-cyan-400">
                {estimatedHeightMeters !== null ? formatLength(estimatedHeightMeters, unit) : '—'}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={detectingPose}
                onClick={() => void runOnDevicePoseDetection()}
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/50 bg-cyan-500/10 px-4 py-2.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
              >
                {detectingPose && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Auto-Detect Pose (MediaPipe)
              </button>
              <button
                type="button"
                disabled={estimatedHeightMeters === null}
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-slate-950 disabled:opacity-40"
              >
                <Save className="h-4 w-4" /> Save Estimate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
