# DimensionX System Architecture

## Modular Separation

- `src/engines/geometry/`: Pure, deterministic, zero-DOM spatial mathematics (Euclidean 3D, vertical/horizontal projections, polygon shoelace & self-intersection detection, 3D Newell planarity check, Kasa circle fit, Smart Fit Checker, construction estimators, unit conversions).
- `src/engines/computer-vision/`: Local planar CV pipeline (grayscale luminance, Sobel gradient edge detection, rectangular boundary estimation, Laplacian sharpness check, 8x8 DLT homography solver, bilinear quad rectification, MediaPipe Pose landmark evaluator).
- `src/engines/tracking/`: Multi-frame endpoint stabilization (`EndpointSampleBuffer` with reticle-jump reset, surface-normal consistency check, MAD outlier rejection), `PoseStabilityTracker`, and honest `TrackingQualityState` evaluation.
- `src/engines/webxr/`: `WebXRMeasurementEngine` wrapping Three.js, `immersive-ar` sessions, `XRHitTestSource`, optional depth sensing, and clean resource disposal.
- `src/engines/calibration/`: Runtime capability probing (`detectDeviceCapabilities`) and coarse non-fingerprinting browser classification.
- `src/database/`: Dexie IndexedDB local-first storage (`measurements`, `projects`, `calibrations`, `roomPlans`) + CSV/JSON serialization.
- `src/services/`: Local PDF/PNG report generator (`jsPDF` + Canvas) and privacy-first `analyticsClient`.
- `functions/api/` + `src/server/`: Cloudflare Pages Functions API backed by Cloudflare D1 SQLite.
