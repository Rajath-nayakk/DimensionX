import { describe, expect, it, beforeEach, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  clearAllLocalData,
  db,
  duplicateMeasurementRecord,
  exportMeasurementsToCSV,
  exportMeasurementsToJSON,
  saveMeasurementRecord,
} from '../../src/database/db';
import { assessStandingPoseLandmarks } from '../../src/engines/computer-vision/poseHeight';
import { isAnalyticsOptedOut, setAnalyticsOptOut } from '../../src/services/analyticsClient';
import App from '../../src/App';

describe('DimensionX application & storage integration', () => {
  beforeEach(async () => {
    await clearAllLocalData();
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('persists, duplicates, exports, and clears measurements in IndexedDB', async () => {
    const saved = await saveMeasurementRecord({
      name: '=Desk Width',
      projectId: 'default-workspace',
      projectName: 'General Measurements',
      tool: 'ar-ruler',
      mode: 'reference',
      primaryValueMeters: 1.4,
      unit: 'cm',
      notes: 'Measured across solid oak top',
    });

    expect(saved.id).toBeDefined();
    const copy = await duplicateMeasurementRecord(saved.id!);
    expect(copy?.name).toBe('=Desk Width (Copy)');

    const all = await db.measurements.toArray();
    expect(all).toHaveLength(2);

    const csv = exportMeasurementsToCSV(all);
    expect(csv).toContain("'=Desk Width");
    expect(csv).toContain('1.4000');

    const json = JSON.parse(exportMeasurementsToJSON(all)) as { count: number };
    expect(json.count).toBe(2);

    await clearAllLocalData();
    expect(await db.measurements.count()).toBe(0);
  });

  it('assesses MediaPipe standing pose landmarks without facial recognition', () => {
    const landmarks = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
    landmarks[0] = { x: 0.5, y: 0.14, visibility: 0.95 }; // nose
    landmarks[2] = { x: 0.49, y: 0.13, visibility: 0.95 }; // leftEye
    landmarks[5] = { x: 0.51, y: 0.13, visibility: 0.95 }; // rightEye
    landmarks[11] = { x: 0.44, y: 0.24, visibility: 0.95 }; // leftShoulder
    landmarks[12] = { x: 0.56, y: 0.24, visibility: 0.95 }; // rightShoulder
    landmarks[23] = { x: 0.46, y: 0.52, visibility: 0.95 }; // leftHip
    landmarks[24] = { x: 0.54, y: 0.52, visibility: 0.95 }; // rightHip
    landmarks[29] = { x: 0.47, y: 0.9, visibility: 0.9 }; // leftHeel
    landmarks[30] = { x: 0.53, y: 0.9, visibility: 0.9 }; // rightHeel
    landmarks[31] = { x: 0.47, y: 0.91, visibility: 0.9 }; // leftFootIdx
    landmarks[32] = { x: 0.53, y: 0.91, visibility: 0.9 }; // rightFootIdx

    const res = assessStandingPoseLandmarks(landmarks);
    expect(res).not.toBeNull();
    expect(res!.fullBodyVisible).toBe(true);
    expect(res!.standingUpright).toBe(true);
    expect(res!.pixelSpanRatio).toBeGreaterThan(0.75);
  });

  it('respects analytics opt-out and wipes anonymous visitor identifier', () => {
    localStorage.setItem('dimensionx_anon_visitor_id', 'vis-12345678');
    setAnalyticsOptOut(true);
    expect(isAnalyticsOptedOut()).toBe(true);
    expect(localStorage.getItem('dimensionx_anon_visitor_id')).toBeNull();
    setAnalyticsOptOut(false);
    expect(isAnalyticsOptedOut()).toBe(false);
  });

  it('renders landing page, falls back cleanly without WebXR, and gates /admin', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      if (url.includes('/api/admin/session')) {
        return new Response(JSON.stringify({ authenticated: false }), { status: 401 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });

    window.history.pushState({}, '', '/');
    render(<App />);

    const user = userEvent.setup();
    expect(await screen.findByText(/Measure anything\. Anywhere\./i)).toBeInTheDocument();
    expect((await screen.findAllByText(/Mode C — Universal Reference/i)).length).toBeGreaterThan(0);

    // Click Tools link and wait for lazy chunk (includes jspdf) on slower CI runners
    const toolsLink = screen.getByRole('link', { name: /Open Spatial Tools/i });
    await user.click(toolsLink);
    await waitFor(
      () => {
        expect(screen.getByText(/Spatial & Planning Utilities/i)).toBeInTheDocument();
      },
      { timeout: 8000 },
    );

    // Navigate to /admin and verify login gate blocks unauthenticated dashboard access
    act(() => {
      window.history.pushState({}, '', '/admin');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /DimensionX Admin Analytics/i })).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
    expect(screen.getByLabelText(/Administrator Password/i)).toBeInTheDocument();
    expect(screen.queryByText(/Total Visits/i)).not.toBeInTheDocument();
  });
});
