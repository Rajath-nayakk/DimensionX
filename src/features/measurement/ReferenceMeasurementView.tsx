import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  Scan,
  Save,
  Undo2,
  RotateCcw,
  AlertTriangle,
  Eye,
  ZoomIn,
} from 'lucide-react';
import type { LengthUnit, Point2D, ToolCategory } from '../../types/measurement';
import {
  REFERENCE_PRESETS,
  computeHomography,
  estimatePerspectiveSkew,
  measureMetricDistanceWithHomography,
  orderQuadCorners,
  applyHomography,
} from '../../engines/computer-vision/homography';
import {
  detectReferenceRectangle,
  estimateSharpnessScore,
  renderSobelOverlay,
} from '../../engines/computer-vision/edgeDetection';
import {
  analyzePolygon2D,
  angleThreePoints2D,
  fitCircleKasa2D,
} from '../../engines/geometry/spatialMath';
import { formatArea, formatLength } from '../../engines/geometry/units';
import { saveMeasurementRecord } from '../../database/db';
import { analyticsClient } from '../../services/analyticsClient';

interface ReferenceMeasurementViewProps {
  tool: ToolCategory;
  unit: LengthUnit;
  calibrationFactor: number;
  onSaved: (message: string) => void;
}

type StepPhase = 'capture' | 'calibrate-ref' | 'measure';

export const ReferenceMeasurementView: React.FC<ReferenceMeasurementViewProps> = ({
  tool,
  unit,
  calibrationFactor,
  onSaved,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loupeRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [phase, setPhase] = useState<StepPhase>('capture');

  const [presetId, setPresetId] = useState<string>('a4-paper');
  const [refWidthMm, setRefWidthMm] = useState<number>(210);
  const [refHeightMm, setRefHeightMm] = useState<number>(297);

  const [capturedImage, setCapturedImage] = useState<HTMLImageElement | null>(null);
  const [imgSize, setImgSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [refCorners, setRefCorners] = useState<[Point2D, Point2D, Point2D, Point2D] | null>(null);
  const [dragCornerIdx, setDragCornerIdx] = useState<number | null>(null);
  const [measurePoints, setMeasurePoints] = useState<Point2D[]>([]);
  const [hoverPoint, setHoverPoint] = useState<Point2D | null>(null);

  const [showEdges, setShowEdges] = useState(false);
  const [savePhotoLocally, setSavePhotoLocally] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [homography, setHomography] = useState<number[] | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const handlePresetChange = (id: string): void => {
    setPresetId(id);
    const found = REFERENCE_PRESETS.find((p) => p.id === id);
    if (found && id !== 'custom') {
      setRefWidthMm(found.widthMm);
      setRefHeightMm(found.heightMm);
    }
  };

  const startCamera = async (): Promise<void> => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API unavailable in this browser. Upload a photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      void analyticsClient.track('camera_started', { tool, mode: 'reference' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Camera permission denied.';
      setCameraError(msg);
      void analyticsClient.track('camera_permission_denied', { tool, mode: 'reference' });
    }
  };

  const processLoadedImage = useCallback((img: HTMLImageElement) => {
    // Downscale huge mobile photos (> 1400px) cleanly for fast mid-range Android memory usage
    const maxDim = 1400;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);

    setCapturedImage(img);
    setImgSize({ w, h });
    setMeasurePoints([]);
    setHomography(null);

    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, w, h);
    const imageData = ctx.getImageData(0, 0, w, h);

    const nextWarnings: string[] = [];
    const sharpness = estimateSharpnessScore(imageData);
    if (sharpness < 35) {
      nextWarnings.push('Low image sharpness / possible motion blur detected. Consider retaking in brighter light.');
    }

    const detected = detectReferenceRectangle(imageData);
    if (detected) {
      setRefCorners(detected.corners);
    } else {
      // Fallback initial quad in center 40% for manual adjustment
      setRefCorners([
        { x: w * 0.25, y: h * 0.3 },
        { x: w * 0.55, y: h * 0.3 },
        { x: w * 0.55, y: h * 0.65 },
        { x: w * 0.25, y: h * 0.65 },
      ]);
      nextWarnings.push(
        'Automatic reference boundary detection was uncertain—drag the 4 cyan corners precisely onto your reference object.',
      );
    }
    setWarnings(nextWarnings);
    setPhase('calibrate-ref');
  }, []);

  const captureFromVideo = (): void => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const tmp = document.createElement('canvas');
    tmp.width = video.videoWidth;
    tmp.height = video.videoHeight;
    const ctx = tmp.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    const img = new Image();
    img.onload = () => {
      stopCamera();
      processLoadedImage(img);
    };
    img.src = tmp.toDataURL('image/jpeg', 0.92);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        stopCamera();
        processLoadedImage(img);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const lockHomography = (): void => {
    if (!refCorners || refWidthMm <= 0 || refHeightMm <= 0) return;
    try {
      const ordered = orderQuadCorners(refCorners);
      setRefCorners(ordered);
      const skew = estimatePerspectiveSkew(ordered);
      const nextWarnings = warnings.filter((w) => !w.includes('perspective'));
      if (skew > 0.35) {
        nextWarnings.push(
          'Steep camera perspective skew detected (>35%). Accuracy improves when camera is more parallel to the surface.',
        );
      }
      setWarnings(nextWarnings);

      const dstMeters: Point2D[] = [
        { x: 0, y: 0 },
        { x: refWidthMm / 1000, y: 0 },
        { x: refWidthMm / 1000, y: refHeightMm / 1000 },
        { x: 0, y: refHeightMm / 1000 },
      ];
      const H = computeHomography(ordered, dstMeters);
      setHomography(H);
      setPhase('measure');
      void analyticsClient.track('calibration_completed', { tool, mode: 'reference' });
    } catch (err) {
      setWarnings((prev) => [
        ...prev,
        err instanceof Error ? err.message : 'Invalid corner selection.',
      ]);
    }
  };

  // Draw canvas & zoom loupe
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !capturedImage || imgSize.w === 0) return;
    canvas.width = imgSize.w;
    canvas.height = imgSize.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, imgSize.w, imgSize.h);
    ctx.drawImage(capturedImage, 0, 0, imgSize.w, imgSize.h);

    if (showEdges) {
      const data = ctx.getImageData(0, 0, imgSize.w, imgSize.h);
      const edgeImg = renderSobelOverlay(data, 65);
      ctx.putImageData(edgeImg, 0, 0);
    }

    // Reference quad overlay
    if (refCorners) {
      ctx.strokeStyle = phase === 'calibrate-ref' ? '#22d3ee' : 'rgba(34, 211, 238, 0.55)';
      ctx.lineWidth = Math.max(2, imgSize.w * 0.003);
      ctx.beginPath();
      refCorners.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.stroke();

      if (phase === 'calibrate-ref') {
        refCorners.forEach((p, idx) => {
          ctx.fillStyle = '#0b0f17';
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(10, imgSize.w * 0.015), 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.font = `bold ${Math.max(12, Math.round(imgSize.w * 0.016))}px sans-serif`;
          ctx.fillText(String(idx + 1), p.x - 4, p.y + 4);
        });
      }
    }

    // Measurement points
    if (measurePoints.length > 0) {
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = Math.max(2.5, imgSize.w * 0.0035);
      ctx.beginPath();
      measurePoints.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      if (tool === 'area' && measurePoints.length >= 3) {
        ctx.closePath();
      }
      ctx.stroke();

      measurePoints.forEach((p) => {
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(6, imgSize.w * 0.009), 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Render zoom loupe around hoverPoint if active
    const loupe = loupeRef.current;
    if (loupe && hoverPoint) {
      const lCtx = loupe.getContext('2d');
      if (lCtx) {
        const lw = loupe.width;
        const lh = loupe.height;
        const srcRadius = 40;
        lCtx.clearRect(0, 0, lw, lh);
        lCtx.drawImage(
          canvas,
          hoverPoint.x - srcRadius,
          hoverPoint.y - srcRadius,
          srcRadius * 2,
          srcRadius * 2,
          0,
          0,
          lw,
          lh,
        );
        lCtx.strokeStyle = '#22d3ee';
        lCtx.lineWidth = 1.5;
        lCtx.beginPath();
        lCtx.moveTo(lw / 2, 0);
        lCtx.lineTo(lw / 2, lh);
        lCtx.moveTo(0, lh / 2);
        lCtx.lineTo(lw, lh / 2);
        lCtx.stroke();
      }
    }
  }, [capturedImage, imgSize, refCorners, measurePoints, phase, showEdges, hoverPoint, tool]);

  const canvasCoordsFromEvent = (e: React.PointerEvent<HTMLCanvasElement>): Point2D => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>): void => {
    const pt = canvasCoordsFromEvent(e);
    setHoverPoint(pt);

    if (phase === 'calibrate-ref' && refCorners) {
      const hitRadius = Math.max(24, imgSize.w * 0.045);
      let bestIdx = -1;
      let bestDist = Infinity;
      refCorners.forEach((c, idx) => {
        const d = Math.hypot(c.x - pt.x, c.y - pt.y);
        if (d < hitRadius && d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      if (bestIdx >= 0) {
        setDragCornerIdx(bestIdx);
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    } else if (phase === 'measure') {
      setMeasurePoints((prev) => {
        const next = [...prev, pt];
        if (next.length === 1) {
          void analyticsClient.track('measurement_started', { tool, mode: 'reference' });
        }
        return next;
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>): void => {
    const pt = canvasCoordsFromEvent(e);
    if (dragCornerIdx !== null && refCorners) {
      setHoverPoint(pt);
      const next = [...refCorners] as [Point2D, Point2D, Point2D, Point2D];
      next[dragCornerIdx] = {
        x: Math.max(0, Math.min(imgSize.w, pt.x)),
        y: Math.max(0, Math.min(imgSize.h, pt.y)),
      };
      setRefCorners(next);
    }
  };

  const handlePointerUp = (): void => {
    setDragCornerIdx(null);
  };

  // Compute metric result in plane
  let resultLabel = 'Place at least 2 points on the target object (same plane as reference)';
  let primaryMeters = 0;
  let areaSqMeters: number | undefined;
  let angleDegrees: number | undefined;
  let polygonWarning: string | null = null;

  if (homography && measurePoints.length >= 2) {
    try {
      const worldPts = measurePoints.map((p) => applyHomography(homography, p));
      if (tool === 'angle' && worldPts.length >= 3) {
        const res = angleThreePoints2D(
          worldPts[worldPts.length - 3]!,
          worldPts[worldPts.length - 2]!,
          worldPts[worldPts.length - 1]!,
        );
        angleDegrees = res.interiorDegrees;
        primaryMeters =
          measureMetricDistanceWithHomography(
            homography,
            measurePoints[measurePoints.length - 3]!,
            measurePoints[measurePoints.length - 1]!,
          ) * calibrationFactor;
        resultLabel = `Interior ${res.interiorDegrees.toFixed(1)}° · Exterior ${res.exteriorDegrees.toFixed(1)}°`;
      } else if (tool === 'area' && worldPts.length >= 3) {
        const poly = analyzePolygon2D(worldPts, false);
        if (!poly.isSimple) {
          polygonWarning = 'Polygon edges intersect! Undo or reorder points to avoid crossing edges.';
        }
        areaSqMeters = poly.area * calibrationFactor * calibrationFactor;
        primaryMeters = poly.perimeter * calibrationFactor;
        resultLabel = `${formatArea(areaSqMeters, unit)} (Perimeter ${formatLength(primaryMeters, unit)})`;
      } else if (tool === 'circle' && worldPts.length >= 3) {
        const fit = fitCircleKasa2D(worldPts);
        primaryMeters = fit.diameter * calibrationFactor;
        areaSqMeters = Math.PI * fit.radius * fit.radius * calibrationFactor * calibrationFactor;
        resultLabel = `Ø ${formatLength(primaryMeters, unit)} · Radius ${formatLength(fit.radius * calibrationFactor, unit)}`;
      } else {
        const p1 = measurePoints[measurePoints.length - 2]!;
        const p2 = measurePoints[measurePoints.length - 1]!;
        primaryMeters = measureMetricDistanceWithHomography(homography, p1, p2) * calibrationFactor;
        resultLabel = formatLength(primaryMeters, unit);
      }
    } catch {
      resultLabel = 'Invalid projection—re-check reference corners.';
    }
  }

  const handleSave = async (): Promise<void> => {
    if (!homography || measurePoints.length < 2) return;
    let imageDataUrl: string | undefined;
    if (savePhotoLocally && canvasRef.current) {
      imageDataUrl = canvasRef.current.toDataURL('image/jpeg', 0.8);
    }
    await saveMeasurementRecord({
      name: `${tool.toUpperCase()} Reference Measurement`,
      projectId: 'default-workspace',
      projectName: 'General Measurements',
      tool,
      mode: 'reference',
      primaryValueMeters: primaryMeters,
      areaSqMeters,
      angleDegrees,
      unit,
      notes: `Planar homography calibrated with ${refWidthMm}×${refHeightMm} mm reference (${measurePoints.length} points).`,
      imageDataUrl,
      quality: {
        state: warnings.length > 0 ? 'calibration-recommended' : 'ready-to-measure',
        sampleCount: measurePoints.length,
        depthAssisted: false,
        anchorBacked: false,
        calibrationFactor,
        warnings,
      },
    });
    void analyticsClient.track('measurement_completed', { tool, mode: 'reference' });
    onSaved('Saved reference-calibrated measurement to local history.');
  };

  const activePreset = REFERENCE_PRESETS.find((p) => p.id === presetId);

  return (
    <div className="space-y-4">
      {/* Reference configuration bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">
              Mode C — Universal Reference Planar Measurement
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Place a known flat reference object on the exact same physical plane as the target.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            2D Planar Homography (Not 3D AR)
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="ref-preset" className="block text-xs font-medium text-slate-500 mb-1">
              Reference Object
            </label>
            <select
              id="ref-preset"
              value={presetId}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {REFERENCE_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ref-w" className="block text-xs font-medium text-slate-500 mb-1">
              Reference Width (mm)
            </label>
            <input
              id="ref-w"
              type="number"
              min={1}
              step="0.1"
              value={refWidthMm}
              onChange={(e) => {
                setPresetId('custom');
                setRefWidthMm(Number(e.target.value));
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label htmlFor="ref-h" className="block text-xs font-medium text-slate-500 mb-1">
              Reference Height (mm)
            </label>
            <input
              id="ref-h"
              type="number"
              min={1}
              step="0.1"
              value={refHeightMm}
              onChange={(e) => {
                setPresetId('custom');
                setRefHeightMm(Number(e.target.value));
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular"
            />
          </div>
        </div>

        {activePreset?.privacyNote && (
          <p className="text-xs text-amber-600 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
            {activePreset.privacyNote}
          </p>
        )}
      </div>

      {/* Capture or Canvas Stage */}
      {phase === 'capture' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-4 space-y-4 text-slate-100">
          {cameraActive ? (
            <div className="space-y-3">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full max-h-[58dvh] rounded-xl bg-black object-contain"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={captureFromVideo}
                  className="flex-1 rounded-xl bg-cyan-500 px-4 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  Capture Frame
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="rounded-xl border border-slate-700 px-4 py-3 text-sm"
                >
                  Stop Camera
                </button>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center space-y-4">
              {cameraError && (
                <div className="max-w-md mx-auto rounded-lg bg-rose-500/15 border border-rose-500/30 p-3 text-xs text-rose-300">
                  {cameraError}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  <Camera className="h-4 w-4" />
                  Open Rear Camera
                </button>
                <label className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-medium cursor-pointer hover:bg-slate-800">
                  <Upload className="h-4 w-4" />
                  Upload Local Photo
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={handleFileUpload}
                  />
                </label>
              </div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Photos are processed 100% locally on your device. Nothing is uploaded to any server.
              </p>
            </div>
          )}
        </div>
      )}

      {(phase === 'calibrate-ref' || phase === 'measure') && (
        <div className="space-y-3">
          {warnings.map((w, i) => (
            <div
              key={i}
              className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{w}</span>
            </div>
          ))}
          {polygonWarning && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{polygonWarning}</span>
            </div>
          )}

          <div className="relative rounded-xl border border-slate-300 dark:border-slate-800 bg-black overflow-hidden">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="w-full max-h-[62dvh] object-contain touch-none cursor-crosshair block mx-auto"
            />
            {hoverPoint && (
              <div className="absolute top-3 right-3 rounded-xl border border-cyan-500/60 bg-slate-950/90 p-1 shadow-lg pointer-events-none">
                <div className="flex items-center gap-1 text-[10px] text-cyan-300 px-1 pb-0.5">
                  <ZoomIn className="h-3 w-3" /> Loupe
                </div>
                <canvas ref={loupeRef} width={96} height={96} className="rounded-lg block" />
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-medium">
                {phase === 'calibrate-ref' ? (
                  <span>Step 1: Align the 4 cyan handles to your reference corners</span>
                ) : (
                  <span className="font-mono-tabular text-lg font-bold text-cyan-500">
                    {resultLabel}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowEdges((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  showEdges
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-400'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                {showEdges ? 'Hide Sobel Edges' : 'Sobel Edges'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {phase === 'calibrate-ref' ? (
                <>
                  <button
                    type="button"
                    onClick={lockHomography}
                    className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                  >
                    <Scan className="h-4 w-4" />
                    Confirm Reference & Calibrate
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCapturedImage(null);
                      setPhase('capture');
                    }}
                    className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm"
                  >
                    Retake / New Photo
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setMeasurePoints((p) => p.slice(0, -1))}
                    disabled={measurePoints.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-sm disabled:opacity-40"
                  >
                    <Undo2 className="h-4 w-4" /> Undo
                  </button>
                  <button
                    type="button"
                    onClick={() => setMeasurePoints([])}
                    disabled={measurePoints.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-sm disabled:opacity-40"
                  >
                    <RotateCcw className="h-4 w-4" /> Clear Points
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhase('calibrate-ref')}
                    className="rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-sm"
                  >
                    Adjust Reference
                  </button>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-500 ml-auto">
                    <input
                      type="checkbox"
                      checked={savePhotoLocally}
                      onChange={(e) => setSavePhotoLocally(e.target.checked)}
                    />
                    Include photo in local record
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={measurePoints.length < 2}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-40"
                  >
                    <Save className="h-4 w-4" /> Save
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
