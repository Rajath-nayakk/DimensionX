# Accuracy Validation & Physical Testing Procedure

## Engineering Development Targets

| Reference Distance | Target Absolute Error |
|---|---|
| 10 cm | 2 mm |
| 50 cm | 5 mm |
| 1 metre | 1 cm |
| 2 metres | 2 cm |
| 5 metres | 5 cm |

> **Important**: These are engineering targets—not guaranteed performance across all surfaces or devices. Automated browser tests validate mathematical logic and UI workflows, **not** physical optical/AR accuracy. Physical testing on real Android hardware is required before publishing observed accuracy figures.

## Physical Test Protocol

1. Prepare a calibrated steel tape measure or Class I ruler and flat reference objects (A4 paper 210×297 mm, 100×100 mm printed calibration square).
2. Test distances: **10 cm, 20 cm, 50 cm, 1 m, 2 m, 3 m, 5 m**.
3. Test conditions:
   - Multiple Android devices (budget, mid-range, flagship)
   - Indoor diffuse light, outdoor daylight, low-texture wall/floor, high-texture wood/tile
   - Perpendicular vs ~30° viewing angle
   - Mode A/B (WebXR AR) vs Mode C (Reference Homography)

## Test Recording Template

| Trial | Device / Browser | Mode | Condition | Actual (cm) | Measured (cm) | Abs Error (cm) | % Error | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | PENDING_PHYSICAL_DEVICE | Mode B / C | Indoor textured | 10.0 | — | — | — | — |
| 2 | PENDING_PHYSICAL_DEVICE | Mode B / C | Indoor textured | 50.0 | — | — | — | — |
| 3 | PENDING_PHYSICAL_DEVICE | Mode B / C | Indoor textured | 100.0 | — | — | — | — |
| 4 | PENDING_PHYSICAL_DEVICE | Mode B / C | Indoor textured | 200.0 | — | — | — | — |
| 5 | PENDING_PHYSICAL_DEVICE | Mode B / C | Indoor textured | 500.0 | — | — | — | — |
