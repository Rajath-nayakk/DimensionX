# Privacy-First Analytics Architecture

## Principles

- **No invasive fingerprinting**: No canvas, WebGL, audio, or sensor fingerprinting.
- **Random first-party ID**: Consenting browsers generate a random UUID (`dimensionx_anon_visitor_id`) stored in `localStorage`. Unique visitors are reported honestly as **estimated unique browsers**.
- **Strict opt-out**: Toggling opt-out in `/settings` deletes the local visitor/session IDs and stops all network events.
- **No sensitive payloads**: Camera frames, videos, measured dimensions, personal notes, precise GPS, emails, phone numbers, and persistent raw IP addresses are never collected and are explicitly rejected by `src/server/validation.ts`.

## Supported Events

`page_view`, `session_started`, `session_heartbeat`, `session_ended`, `camera_started`, `camera_permission_denied`, `ar_session_started`, `ar_session_failed`, `measurement_started`, `measurement_completed`, `measurement_failed`, `tool_opened`, `calibration_completed`, `report_exported`, `pwa_installed`, `application_error`.

## Heartbeat & Active Browsers

- Sent at most once every 60 seconds **only** while `document.visibilityState === 'visible'`.
- Recently active browsers are defined as distinct consenting `visitor_id` values with activity in the preceding 5 minutes.
- All dashboard dates and aggregates use the **Asia/Kolkata (IST, UTC+05:30)** timezone.
