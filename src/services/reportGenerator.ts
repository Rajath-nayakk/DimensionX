import { jsPDF } from 'jspdf';
import type { SavedMeasurement } from '../types/measurement';
import { formatArea, formatLength, formatVolume } from '../engines/geometry/units';
import { exportMeasurementsToCSV, exportMeasurementsToJSON } from '../database/db';

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Generates a structured local PDF measurement report using jsPDF.
 */
export function downloadMeasurementPdfReport(record: SavedMeasurement): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 16;
  let y = 18;

  // Header
  doc.setFillColor(11, 15, 23);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(34, 211, 238);
  doc.setFontSize(18);
  doc.text('DimensionX', margin, 14);
  doc.setTextColor(226, 232, 240);
  doc.setFontSize(10);
  doc.text('Reality. Measured. — Local Spatial Measurement Report', margin, 22);

  y = 42;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(15);
  doc.text(record.name, margin, y);
  y += 8;

  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  const metaRows: Array<[string, string]> = [
    ['Project', record.projectName],
    ['Date', new Date(record.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST'],
    ['Tool', record.tool],
    ['Measurement Method', record.mode],
    ['Primary Dimension', formatLength(record.primaryValueMeters, record.unit)],
  ];

  if (record.secondaryValueMeters !== undefined) {
    metaRows.push(['Secondary Dimension', formatLength(record.secondaryValueMeters, record.unit)]);
  }
  if (record.tertiaryValueMeters !== undefined) {
    metaRows.push(['Height / Depth', formatLength(record.tertiaryValueMeters, record.unit)]);
  }
  if (record.areaSqMeters !== undefined) {
    metaRows.push(['Calculated Area', formatArea(record.areaSqMeters, record.unit)]);
  }
  if (record.volumeCuMeters !== undefined) {
    metaRows.push(['Calculated Volume', formatVolume(record.volumeCuMeters, record.unit)]);
  }
  if (record.angleDegrees !== undefined) {
    metaRows.push(['Measured Angle', `${record.angleDegrees.toFixed(1)}°`]);
  }
  if (record.quality) {
    metaRows.push([
      'Tracking Quality',
      `${record.quality.state} (${record.quality.sampleCount} samples, cal=${record.quality.calibrationFactor.toFixed(3)})`,
    ]);
  }

  for (const [k, v] of metaRows) {
    doc.setFont('helvetica', 'bold');
    doc.text(`${k}:`, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.text(String(v), margin + 48, y);
    y += 7;
  }

  if (record.notes.trim()) {
    y += 3;
    doc.setFont('helvetica', 'bold');
    doc.text('Notes:', margin, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(record.notes, 178) as string[];
    doc.text(lines, margin, y);
    y += lines.length * 5.5;
  }

  if (record.imageDataUrl) {
    y += 4;
    try {
      doc.addImage(record.imageDataUrl, 'JPEG', margin, y, 90, 62);
      y += 66;
    } catch {
      // Skip invalid embedded image
    }
  }

  // Disclaimer footer
  const footerY = Math.max(y + 10, 265);
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, footerY - 4, 194, footerY - 4);
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Disclaimer: DimensionX provides general measurement estimates using WebXR or calibrated reference geometry. It is not a certified surveying, medical, or structural engineering instrument. Verify precision-critical dimensions independently.',
    margin,
    footerY,
    { maxWidth: 178 },
  );

  const safeSlug = record.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'measurement';
  doc.save(`dimensionx-${safeSlug}.pdf`);
}

/**
 * Generates a high-contrast PNG summary card for a measurement record.
 */
export async function downloadMeasurementPngReport(record: SavedMeasurement): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 680;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#0b0f17';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('DimensionX', 56, 82);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Reality. Measured.', 272, 82);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.fillText(record.name.slice(0, 36), 56, 152);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 64px ui-monospace, monospace';
  ctx.fillText(formatLength(record.primaryValueMeters, record.unit), 56, 244);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '24px system-ui, sans-serif';
  let y = 310;
  const lines = [
    `Project: ${record.projectName}`,
    `Tool / Method: ${record.tool} (${record.mode})`,
    record.areaSqMeters !== undefined ? `Area: ${formatArea(record.areaSqMeters, record.unit)}` : null,
    record.volumeCuMeters !== undefined
      ? `Volume: ${formatVolume(record.volumeCuMeters, record.unit)}`
      : null,
    record.angleDegrees !== undefined ? `Angle: ${record.angleDegrees.toFixed(1)}°` : null,
    `Recorded: ${new Date(record.createdAt).toLocaleString()}`,
    record.quality ? `Tracking state: ${record.quality.state}` : null,
  ].filter(Boolean) as string[];

  for (const line of lines) {
    ctx.fillText(line, 56, y);
    y += 40;
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(
    'General measurement assistance only. Verify precision-critical dimensions independently.',
    56,
    622,
  );

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (blob) {
    const safeSlug = record.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'report';
    triggerBlobDownload(blob, `dimensionx-${safeSlug}.png`);
  }
}

export function downloadRecordsCsv(records: SavedMeasurement[]): void {
  const csv = exportMeasurementsToCSV(records);
  triggerBlobDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'dimensionx-measurements.csv');
}

export function downloadRecordsJson(records: SavedMeasurement[]): void {
  const json = exportMeasurementsToJSON(records);
  triggerBlobDownload(
    new Blob([json], { type: 'application/json;charset=utf-8' }),
    'dimensionx-measurements.json',
  );
}

export async function shareMeasurementSummary(record: SavedMeasurement): Promise<boolean> {
  if (!navigator.share) return false;
  try {
    await navigator.share({
      title: `DimensionX: ${record.name}`,
      text: `${record.name} — ${formatLength(record.primaryValueMeters, record.unit)} (${record.tool}, ${record.mode})`,
    });
    return true;
  } catch {
    return false;
  }
}
