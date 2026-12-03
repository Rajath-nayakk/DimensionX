import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  Copy,
  Trash2,
  Download,
  Share2,
  FileText,
  Image as ImageIcon,
  FolderPlus,
  Edit3,
  Check,
} from 'lucide-react';
import {
  clearAllLocalData,
  db,
  duplicateMeasurementRecord,
  ensureDefaultProject,
} from '../database/db';
import type { MeasurementProject, SavedMeasurement, ToolCategory } from '../types/measurement';
import { formatArea, formatLength, formatVolume } from '../engines/geometry/units';
import {
  downloadMeasurementPdfReport,
  downloadMeasurementPngReport,
  downloadRecordsCsv,
  downloadRecordsJson,
  shareMeasurementSummary,
} from '../services/reportGenerator';
import { analyticsClient } from '../services/analyticsClient';

export const HistoryPage: React.FC = () => {
  const [records, setRecords] = useState<SavedMeasurement[]>([]);
  const [projects, setProjects] = useState<MeasurementProject[]>([]);
  const [search, setSearch] = useState('');
  const [toolFilter, setToolFilter] = useState<string>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [newProjectName, setNewProjectName] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const loadData = useCallback(async () => {
    await ensureDefaultProject();
    const [allMeas, allProj] = await Promise.all([
      db.measurements.orderBy('createdAt').reverse().toArray(),
      db.projects.toArray(),
    ]);
    setRecords(allMeas);
    setProjects(allProj);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (toolFilter !== 'all' && r.tool !== toolFilter) return false;
      if (projectFilter !== 'all' && r.projectId !== projectFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          r.name.toLowerCase().includes(q) ||
          r.notes.toLowerCase().includes(q) ||
          r.projectName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [records, toolFilter, projectFilter, search]);

  const handleCreateProject = async (): Promise<void> => {
    if (!newProjectName.trim()) return;
    const now = new Date().toISOString();
    await db.projects.put({
      id: crypto.randomUUID(),
      name: newProjectName.trim(),
      description: 'User measurement project',
      createdAt: now,
      updatedAt: now,
    });
    setNewProjectName('');
    await loadData();
  };

  const handleSaveEdit = async (id: number): Promise<void> => {
    await db.measurements.update(id, {
      name: editName.trim() || 'Untitled Measurement',
      notes: editNotes,
      updatedAt: new Date().toISOString(),
    });
    setEditingId(null);
    await loadData();
  };

  const handleDelete = async (id: number): Promise<void> => {
    await db.measurements.delete(id);
    await loadData();
  };

  const handleDuplicate = async (id: number): Promise<void> => {
    await duplicateMeasurementRecord(id);
    await loadData();
  };

  const handleClearAll = async (): Promise<void> => {
    await clearAllLocalData();
    setConfirmClear(false);
    await loadData();
  };

  const uniqueTools = Array.from(new Set(records.map((r) => r.tool))) as ToolCategory[];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Local Measurement History</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Stored offline in browser IndexedDB. Export full reports anytime.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => {
              downloadRecordsCsv(filtered);
              void analyticsClient.track('report_exported', { mode: 'csv' });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => {
              downloadRecordsJson(filtered);
              void analyticsClient.track('report_exported', { mode: 'json' });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> JSON
          </button>
          {!confirmClear ? (
            <button
              type="button"
              disabled={records.length === 0}
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-medium text-rose-400 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear All
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleClearAll()}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Confirm Delete All Local Data
            </button>
          )}
        </div>
      </div>

      {/* Filters & Project Creation */}
      <div className="grid gap-3 md:grid-cols-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
        <div className="relative">
          <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or notes…"
            aria-label="Search measurements"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent pl-9 pr-3 py-2 text-xs"
          />
        </div>

        <select
          aria-label="Filter by tool"
          value={toolFilter}
          onChange={(e) => setToolFilter(e.target.value)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-xs"
        >
          <option value="all">All tools</option>
          {uniqueTools.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-xs"
        >
          <option value="all">All projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <div className="flex gap-1.5">
          <input
            type="text"
            value={newProjectName}
            onChange={(e) => setNewProjectName(e.target.value)}
            placeholder="New project name"
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={() => void handleCreateProject()}
            aria-label="Create project"
            className="inline-flex items-center justify-center rounded-lg bg-cyan-500 px-3 text-slate-950"
          >
            <FolderPlus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Records List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
          No saved measurements match your filters yet. Capture a measurement or save a calculation
          to see it here.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => (
            <article
              key={r.uuid}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                {editingId === r.id ? (
                  <div className="flex-1 space-y-2">
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded border border-cyan-500 bg-transparent px-2.5 py-1 text-sm font-semibold"
                    />
                    <textarea
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      rows={2}
                      className="w-full rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => r.id && void handleSaveEdit(r.id)}
                      className="inline-flex items-center gap-1 rounded bg-emerald-500 px-3 py-1 text-xs font-semibold text-slate-950"
                    >
                      <Check className="h-3.5 w-3.5" /> Save Changes
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-semibold">{r.name}</h2>
                      <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] uppercase text-slate-500 dark:text-slate-300">
                        {r.tool}
                      </span>
                      <span className="rounded bg-cyan-500/10 px-2 py-0.5 text-[10px] text-cyan-500">
                        {r.mode}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {r.projectName} · {new Date(r.createdAt).toLocaleString()}
                    </div>
                  </div>
                )}

                <div className="text-right font-mono-tabular">
                  <div className="text-lg font-bold text-cyan-500">
                    {formatLength(r.primaryValueMeters, r.unit)}
                  </div>
                  {r.areaSqMeters !== undefined && (
                    <div className="text-xs text-slate-400">{formatArea(r.areaSqMeters, r.unit)}</div>
                  )}
                  {r.volumeCuMeters !== undefined && (
                    <div className="text-xs text-slate-400">
                      {formatVolume(r.volumeCuMeters, r.unit)}
                    </div>
                  )}
                  {r.angleDegrees !== undefined && (
                    <div className="text-xs text-slate-400">{r.angleDegrees.toFixed(1)}°</div>
                  )}
                </div>
              </div>

              {r.notes && editingId !== r.id && (
                <p className="text-xs text-slate-500 dark:text-slate-400">{r.notes}</p>
              )}

              {r.imageDataUrl && (
                <img
                  src={r.imageDataUrl}
                  alt={`Saved snapshot for ${r.name}`}
                  className="max-h-36 rounded-lg border border-slate-800 object-contain"
                />
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() => {
                    downloadMeasurementPdfReport(r);
                    void analyticsClient.track('report_exported', { tool: r.tool, mode: 'pdf' });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs"
                >
                  <FileText className="h-3.5 w-3.5" /> PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void downloadMeasurementPngReport(r);
                    void analyticsClient.track('report_exported', { tool: r.tool, mode: 'png' });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs"
                >
                  <ImageIcon className="h-3.5 w-3.5" /> PNG
                </button>
                <button
                  type="button"
                  onClick={() => void shareMeasurementSummary(r)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs"
                >
                  <Share2 className="h-3.5 w-3.5" /> Share
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!r.id) return;
                    setEditingId(r.id);
                    setEditName(r.name);
                    setEditNotes(r.notes);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => r.id && void handleDuplicate(r.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs"
                >
                  <Copy className="h-3.5 w-3.5" /> Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => r.id && void handleDelete(r.id)}
                  className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1 text-xs text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
