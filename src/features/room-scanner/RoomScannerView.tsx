import React, { useMemo, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Plus, Undo2, Redo2, Download, Save, Trash2, DoorOpen } from 'lucide-react';
import type { Point2D, RoomOpening } from '../../types/measurement';
import { analyzePolygon2D, distance2D } from '../../engines/geometry/spatialMath';
import { formatArea, formatLength } from '../../engines/geometry/units';
import { useAppContext } from '../../app/AppContext';
import { db, saveMeasurementRecord } from '../../database/db';
import { triggerBlobDownload } from '../../services/reportGenerator';

export const RoomScannerView: React.FC<{ onSaved?: (msg: string) => void }> = ({ onSaved }) => {
  const { unit } = useAppContext();
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [roomName, setRoomName] = useState('Living Room');
  const [ceilingHeight, setCeilingHeight] = useState(2.9);
  const [corners, setCorners] = useState<Point2D[]>([
    { x: 0, y: 0 },
    { x: 4.2, y: 0 },
    { x: 4.2, y: 3.4 },
    { x: 0, y: 3.4 },
  ]);
  const [undoStack, setUndoStack] = useState<Point2D[][]>([]);
  const [redoStack, setRedoStack] = useState<Point2D[][]>([]);
  const [newX, setNewX] = useState('0');
  const [newY, setNewY] = useState('0');

  const [openings, setOpenings] = useState<RoomOpening[]>([
    { id: 'door-1', type: 'door', wallIndex: 0, widthMeters: 0.9, heightMeters: 2.1, label: 'Entry Door' },
    { id: 'win-1', type: 'window', wallIndex: 1, widthMeters: 1.5, heightMeters: 1.2, label: 'Window' },
  ]);

  const commitCorners = (next: Point2D[]): void => {
    setUndoStack((s) => [...s, corners]);
    setRedoStack([]);
    setCorners(next);
  };

  const undo = (): void => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1]!;
    setRedoStack((r) => [...r, corners]);
    setUndoStack((u) => u.slice(0, -1));
    setCorners(prev);
  };

  const redo = (): void => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1]!;
    setUndoStack((u) => [...u, corners]);
    setRedoStack((r) => r.slice(0, -1));
    setCorners(next);
  };

  const metrics = useMemo(() => {
    if (corners.length < 3) {
      return { floorArea: 0, perimeter: 0, netWallArea: 0, isSimple: true, wallLengths: [] as number[] };
    }
    const analysis = analyzePolygon2D(corners, false);
    const wallLengths = corners.map((c, i) => distance2D(c, corners[(i + 1) % corners.length]!));
    const grossWallArea = analysis.perimeter * Math.max(0, ceilingHeight);
    const openingsArea = openings.reduce((s, o) => s + o.widthMeters * o.heightMeters, 0);
    return {
      floorArea: analysis.area,
      perimeter: analysis.perimeter,
      netWallArea: Math.max(0, grossWallArea - openingsArea),
      isSimple: analysis.isSimple,
      wallLengths,
    };
  }, [corners, ceilingHeight, openings]);

  // SVG bounding viewbox
  const svgBounds = useMemo(() => {
    if (corners.length === 0) return { minX: 0, minY: 0, w: 6, h: 6 };
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);
    const minX = Math.min(...xs) - 0.8;
    const maxX = Math.max(...xs) + 0.8;
    const minY = Math.min(...ys) - 0.8;
    const maxY = Math.max(...ys) + 0.8;
    return { minX, minY, w: Math.max(2, maxX - minX), h: Math.max(2, maxY - minY) };
  }, [corners]);

  const exportSvg = (): void => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const xml = serializer.serializeToString(svgRef.current);
    triggerBlobDownload(
      new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }),
      `${roomName.toLowerCase().replace(/\s+/g, '-')}-floorplan.svg`,
    );
  };

  const exportPng = (): void => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const xml = serializer.serializeToString(svgRef.current);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 800;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#0b0f17';
      ctx.fillRect(0, 0, 1200, 800);
      ctx.drawImage(img, 0, 0, 1200, 800);
      canvas.toBlob((blob) => {
        if (blob) {
          triggerBlobDownload(
            blob,
            `${roomName.toLowerCase().replace(/\s+/g, '-')}-floorplan.png`,
          );
        }
      }, 'image/png');
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  };

  const exportPdf = (): void => {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    doc.setFontSize(16);
    doc.text(`DimensionX Guided Floor Plan — ${roomName}`, 16, 20);
    doc.setFontSize(10);
    doc.text(`Floor Area: ${formatArea(metrics.floorArea, unit)}`, 16, 30);
    doc.text(`Perimeter: ${formatLength(metrics.perimeter, unit)}`, 16, 36);
    doc.text(`Ceiling Height: ${formatLength(ceilingHeight, unit)}`, 16, 42);
    doc.text(`Net Wall Area (excl. openings): ${formatArea(metrics.netWallArea, unit)}`, 16, 48);
    let y = 58;
    metrics.wallLengths.forEach((len, idx) => {
      doc.text(`Wall ${idx + 1}: ${formatLength(len, unit)}`, 16, y);
      y += 6;
    });
    doc.setFontSize(8.5);
    doc.text(
      'Guided corner-based 2D floor plan (not an automated 3D mesh reconstruction).',
      16,
      275,
    );
    doc.save(`${roomName.toLowerCase().replace(/\s+/g, '-')}-floorplan.pdf`);
  };

  const handleSaveRoom = async (): Promise<void> => {
    await db.roomPlans.put({
      id: crypto.randomUUID(),
      name: roomName,
      corners,
      ceilingHeightMeters: ceilingHeight,
      openings,
      createdAt: new Date().toISOString(),
    });
    await saveMeasurementRecord({
      name: `Room Plan: ${roomName}`,
      projectId: 'default-workspace',
      projectName: 'General Measurements',
      tool: 'room-scanner',
      mode: 'calculator',
      primaryValueMeters: metrics.perimeter,
      tertiaryValueMeters: ceilingHeight,
      areaSqMeters: metrics.floorArea,
      unit,
      notes: `${corners.length} corners, ${openings.length} doors/windows, net wall area ${metrics.netWallArea.toFixed(2)} m².`,
    });
    onSaved?.(`Saved "${roomName}" floor plan locally.`);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Guided Room Scanner & 2D Floor Planner</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Guided corner-based 2D floor plan projected onto a floor plane (not full 3D mesh reconstruction).
            </p>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={undo}
              disabled={undoStack.length === 0}
              className="rounded-lg border border-slate-300 dark:border-slate-700 p-2 disabled:opacity-40"
              aria-label="Undo corner change"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={redoStack.length === 0}
              className="rounded-lg border border-slate-300 dark:border-slate-700 p-2 disabled:opacity-40"
              aria-label="Redo corner change"
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="room-name" className="block text-xs font-medium text-slate-500 mb-1">
              Room Name
            </label>
            <input
              id="room-name"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="ceiling-h" className="block text-xs font-medium text-slate-500 mb-1">
              Ceiling Height (metres)
            </label>
            <input
              id="ceiling-h"
              type="number"
              step="0.05"
              min="1"
              value={ceilingHeight}
              onChange={(e) => setCeilingHeight(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular"
            />
          </div>
        </div>
      </div>

      {/* Interactive Scaled SVG Floor Plan */}
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0b0f17] p-4 space-y-3">
          <svg
            ref={svgRef}
            viewBox={`${svgBounds.minX} ${svgBounds.minY} ${svgBounds.w} ${svgBounds.h}`}
            className="w-full h-72 rounded-lg bg-slate-950 border border-slate-800"
            role="img"
            aria-label={`2D floor plan for ${roomName}`}
          >
            {corners.length >= 3 && (
              <polygon
                points={corners.map((c) => `${c.x},${c.y}`).join(' ')}
                fill="rgba(34, 211, 238, 0.12)"
                stroke="#22d3ee"
                strokeWidth={Math.max(0.04, svgBounds.w * 0.008)}
              />
            )}
            {corners.map((c, idx) => {
              const next = corners[(idx + 1) % corners.length]!;
              const midX = (c.x + next.x) / 2;
              const midY = (c.y + next.y) / 2;
              const len = metrics.wallLengths[idx] ?? 0;
              return (
                <g key={idx}>
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={Math.max(0.08, svgBounds.w * 0.015)}
                    fill="#38bdf8"
                  />
                  {corners.length >= 3 && (
                    <text
                      x={midX}
                      y={midY}
                      fill="#e2e8f0"
                      fontSize={Math.max(0.18, svgBounds.w * 0.032)}
                      textAnchor="middle"
                    >
                      {formatLength(len, unit, 2)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {!metrics.isSimple && (
            <p className="text-xs text-rose-400">
              Warning: Room boundary edges self-intersect. Reorder corners to form a clean perimeter.
            </p>
          )}

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-slate-900 p-2.5 border border-slate-800">
              <div className="text-[11px] text-slate-400">Floor Area</div>
              <div className="text-sm font-bold font-mono-tabular text-cyan-300">
                {formatArea(metrics.floorArea, unit)}
              </div>
            </div>
            <div className="rounded-lg bg-slate-900 p-2.5 border border-slate-800">
              <div className="text-[11px] text-slate-400">Perimeter</div>
              <div className="text-sm font-bold font-mono-tabular text-slate-100">
                {formatLength(metrics.perimeter, unit)}
              </div>
            </div>
            <div className="rounded-lg bg-slate-900 p-2.5 border border-slate-800">
              <div className="text-[11px] text-slate-400">Net Wall Area</div>
              <div className="text-sm font-bold font-mono-tabular text-emerald-300">
                {formatArea(metrics.netWallArea, unit)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportSvg}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" /> SVG
            </button>
            <button
              type="button"
              onClick={exportPng}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" /> PNG
            </button>
            <button
              type="button"
              onClick={exportPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" /> PDF
            </button>
            <button
              type="button"
              onClick={() => void handleSaveRoom()}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950"
            >
              <Save className="h-3.5 w-3.5" /> Save Plan
            </button>
          </div>
        </div>

        {/* Corner & Openings Editor */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-4">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Corners (metres X, Y)
            </h3>
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {corners.map((c, idx) => (
                <div key={idx} className="flex items-center gap-1.5 text-xs">
                  <span className="w-6 font-mono-tabular text-slate-500">#{idx + 1}</span>
                  <input
                    type="number"
                    step="0.1"
                    value={c.x}
                    onChange={(e) => {
                      const next = corners.map((pt, i) =>
                        i === idx ? { ...pt, x: Number(e.target.value) } : pt,
                      );
                      commitCorners(next);
                    }}
                    aria-label={`Corner ${idx + 1} X`}
                    className="w-20 rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 font-mono-tabular"
                  />
                  <input
                    type="number"
                    step="0.1"
                    value={c.y}
                    onChange={(e) => {
                      const next = corners.map((pt, i) =>
                        i === idx ? { ...pt, y: Number(e.target.value) } : pt,
                      );
                      commitCorners(next);
                    }}
                    aria-label={`Corner ${idx + 1} Y`}
                    className="w-20 rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 font-mono-tabular"
                  />
                  <button
                    type="button"
                    disabled={corners.length <= 3}
                    onClick={() => commitCorners(corners.filter((_, i) => i !== idx))}
                    className="p-1 text-slate-400 hover:text-rose-400 disabled:opacity-30"
                    aria-label={`Remove corner ${idx + 1}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1.5 mt-2">
              <input
                type="number"
                step="0.1"
                value={newX}
                onChange={(e) => setNewX(e.target.value)}
                placeholder="X (m)"
                className="w-20 rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 text-xs font-mono-tabular"
              />
              <input
                type="number"
                step="0.1"
                value={newY}
                onChange={(e) => setNewY(e.target.value)}
                placeholder="Y (m)"
                className="w-20 rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 text-xs font-mono-tabular"
              />
              <button
                type="button"
                onClick={() =>
                  commitCorners([...corners, { x: Number(newX) || 0, y: Number(newY) || 0 }])
                }
                className="inline-flex items-center gap-1 rounded bg-cyan-500 px-2.5 py-1 text-xs font-semibold text-slate-950"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                <DoorOpen className="h-3.5 w-3.5" /> Doors & Windows
              </h3>
              <button
                type="button"
                onClick={() =>
                  setOpenings((o) => [
                    ...o,
                    {
                      id: crypto.randomUUID(),
                      type: 'window',
                      wallIndex: 0,
                      widthMeters: 1.2,
                      heightMeters: 1.0,
                      label: `Opening ${o.length + 1}`,
                    },
                  ])
                }
                className="text-xs text-cyan-400 hover:underline"
              >
                + Add Opening
              </button>
            </div>
            <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
              {openings.map((op) => (
                <div key={op.id} className="flex items-center gap-1.5 text-xs">
                  <select
                    value={op.type}
                    onChange={(e) =>
                      setOpenings((list) =>
                        list.map((item) =>
                          item.id === op.id
                            ? { ...item, type: e.target.value as 'door' | 'window' }
                            : item,
                        ),
                      )
                    }
                    className="rounded border border-slate-300 dark:border-slate-700 bg-transparent px-1.5 py-1"
                  >
                    <option value="door">Door</option>
                    <option value="window">Window</option>
                  </select>
                  <input
                    type="number"
                    step="0.05"
                    value={op.widthMeters}
                    onChange={(e) =>
                      setOpenings((list) =>
                        list.map((item) =>
                          item.id === op.id ? { ...item, widthMeters: Number(e.target.value) } : item,
                        ),
                      )
                    }
                    aria-label="Opening width metres"
                    className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-transparent px-1.5 py-1 font-mono-tabular"
                  />
                  <span>×</span>
                  <input
                    type="number"
                    step="0.05"
                    value={op.heightMeters}
                    onChange={(e) =>
                      setOpenings((list) =>
                        list.map((item) =>
                          item.id === op.id
                            ? { ...item, heightMeters: Number(e.target.value) }
                            : item,
                        ),
                      )
                    }
                    aria-label="Opening height metres"
                    className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-transparent px-1.5 py-1 font-mono-tabular"
                  />
                  <button
                    type="button"
                    onClick={() => setOpenings((list) => list.filter((i) => i.id !== op.id))}
                    className="ml-auto text-slate-400 hover:text-rose-400"
                    aria-label="Delete opening"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
