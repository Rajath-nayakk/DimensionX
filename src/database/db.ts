import Dexie, { type Table } from 'dexie';
import type {
  CalibrationProfile,
  MeasurementProject,
  RoomPlan,
  SavedMeasurement,
} from '../types/measurement';

export class DimensionXDatabase extends Dexie {
  measurements!: Table<SavedMeasurement, number>;
  projects!: Table<MeasurementProject, string>;
  calibrations!: Table<CalibrationProfile, string>;
  roomPlans!: Table<RoomPlan, string>;

  constructor() {
    super('dimensionx_local_db');
    this.version(1).stores({
      measurements: '++id, uuid, projectId, tool, mode, createdAt, name',
      projects: 'id, name, createdAt',
      calibrations: 'id, updatedAt',
      roomPlans: 'id, name, createdAt',
    });
  }
}

export const db = new DimensionXDatabase();

export const DEFAULT_PROJECT_ID = 'default-workspace';

export async function ensureDefaultProject(): Promise<MeasurementProject> {
  const existing = await db.projects.get(DEFAULT_PROJECT_ID);
  if (existing) return existing;
  const now = new Date().toISOString();
  const project: MeasurementProject = {
    id: DEFAULT_PROJECT_ID,
    name: 'General Measurements',
    description: 'Default local measurement workspace',
    createdAt: now,
    updatedAt: now,
  };
  await db.projects.put(project);
  return project;
}

export async function saveMeasurementRecord(
  input: Omit<SavedMeasurement, 'id' | 'uuid' | 'createdAt' | 'updatedAt'>,
): Promise<SavedMeasurement> {
  await ensureDefaultProject();
  const now = new Date().toISOString();
  const record: SavedMeasurement = {
    ...input,
    uuid: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  };
  const id = await db.measurements.add(record);
  return { ...record, id };
}

export async function duplicateMeasurementRecord(id: number): Promise<SavedMeasurement | null> {
  const original = await db.measurements.get(id);
  if (!original) return null;
  const now = new Date().toISOString();
  const copy: SavedMeasurement = {
    ...original,
    uuid: crypto.randomUUID(),
    name: `${original.name} (Copy)`,
    createdAt: now,
    updatedAt: now,
  };
  delete copy.id;
  const newId = await db.measurements.add(copy);
  return { ...copy, id: newId };
}

export async function getActiveCalibrationFactor(): Promise<number> {
  const active = await db.calibrations.get('active');
  return active?.scaleFactor ?? 1.0;
}

export async function saveCalibrationFactor(
  scaleFactor: number,
  referenceDistanceMeters?: number,
  measuredDistanceMeters?: number,
): Promise<CalibrationProfile> {
  const profile: CalibrationProfile = {
    id: 'active',
    name: 'Active Device Calibration',
    scaleFactor,
    referenceDistanceMeters,
    measuredDistanceMeters,
    updatedAt: new Date().toISOString(),
  };
  await db.calibrations.put(profile);
  return profile;
}

export async function clearAllLocalData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.measurements, db.projects, db.calibrations, db.roomPlans],
    async () => {
      await db.measurements.clear();
      await db.projects.clear();
      await db.calibrations.clear();
      await db.roomPlans.clear();
    },
  );
}

export function exportMeasurementsToJSON(records: SavedMeasurement[]): string {
  return JSON.stringify(
    {
      application: 'DimensionX',
      exportedAt: new Date().toISOString(),
      count: records.length,
      measurements: records,
    },
    null,
    2,
  );
}

function escapeCsvCell(value: string): string {
  const safe =
    /^[=+@\t\r]/.test(value) || /^-[^0-9.]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportMeasurementsToCSV(records: SavedMeasurement[]): string {
  const headers = [
    'UUID',
    'Name',
    'Project',
    'Tool',
    'Mode',
    'Primary (m)',
    'Secondary (m)',
    'Tertiary (m)',
    'Area (m2)',
    'Volume (m3)',
    'Angle (deg)',
    'Unit',
    'Tracking State',
    'Notes',
    'Created At',
  ];
  const rows = records.map((r) => [
    r.uuid,
    r.name,
    r.projectName,
    r.tool,
    r.mode,
    r.primaryValueMeters.toFixed(4),
    r.secondaryValueMeters !== undefined ? r.secondaryValueMeters.toFixed(4) : '',
    r.tertiaryValueMeters !== undefined ? r.tertiaryValueMeters.toFixed(4) : '',
    r.areaSqMeters !== undefined ? r.areaSqMeters.toFixed(4) : '',
    r.volumeCuMeters !== undefined ? r.volumeCuMeters.toFixed(4) : '',
    r.angleDegrees !== undefined ? r.angleDegrees.toFixed(2) : '',
    r.unit,
    r.quality?.state ?? 'n/a',
    r.notes,
    r.createdAt,
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}
