# Browser Compatibility Matrix

DimensionX relies on **runtime feature detection** (`src/engines/calibration/deviceCapabilities.ts`) rather than brittle user-agent sniffing.

| Browser / OS | Mode A (WebXR + Depth) | Mode B (WebXR Hit-Test) | Mode C (Reference CV) | Digital Level | PWA Install | Verification Status |
|---|---|---|---|---|---|---|
| Chrome (Android, ARCore) | If supported by device | Supported | Supported | Supported | Supported | Physical device test pending |
| Edge (Android, ARCore) | If supported by device | Supported | Supported | Supported | Supported | Physical device test pending |
| Brave (Android) | Runtime detected | Runtime detected | Supported | Supported | Supported | Physical device test pending |
| Samsung Internet (Android) | Runtime detected | Runtime detected | Supported | Supported | Supported | Physical device test pending |
| Firefox (Android / Desktop) | Not supported | Not supported | Supported | Android supported | Desktop/Android partial | Automated Chromium E2E verified; Firefox physical pending |
| Desktop Chrome / Edge | No ARCore | No ARCore | Supported (Photo / Webcam) | No inertial sensor | Supported | Verified via Playwright |
| iOS Safari | Not supported | Not supported | Supported | Requires user permission prompt | Add to Home Screen | Physical iOS test pending |
