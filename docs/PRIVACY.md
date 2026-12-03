# Privacy & Data Handling Summary

- **Local Processing**: Camera video, WebXR spatial poses, Sobel edge detection, DLT homography, and MediaPipe Pose Landmarks run locally inside the browser.
- **Local Storage**: Saved measurements, room floor plans, calibration profiles, and opt-in photos live exclusively in browser IndexedDB (`dimensionx_local_db`).
- **Anonymous Usage Analytics**: Lightweight anonymous events are sent when enabled; users can opt out immediately from `/settings`.
- **No Tracking Ads / No Registration**: Zero third-party ad networks, zero user accounts.
