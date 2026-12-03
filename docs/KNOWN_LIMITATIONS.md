# Known Limitations

1. **Non-Certified Utility**: DimensionX is a general-purpose spatial assistant and must not replace certified surveying, medical, or structural engineering tools.
2. **Planar Constraint in Mode C**: Universal Reference homography assumes the reference object and measured target lie on the **same physical flat plane**. Measuring elevated 3D objects off the reference plane introduces projective error.
3. **WebXR Surface Dependencies**: WebXR Hit-Test struggles on featureless glossy walls, mirrors, dark rooms, or glass surfaces.
4. **Guided Room Planner**: Produces a 2D floor plan from marked corners and ceiling height rather than an automated 3D LiDAR mesh.
5. **Fit Checker**: Evaluates bounding-box and doorway cross-section geometry; cannot verify tight hallway turn radii, stairs, or protruding fixtures.
6. **Human Height Estimates**: Dependent on upright standing posture, full head-to-heel visibility, and an accurate coplanar vertical reference.
7. **Physical Device Validation**: Physical Android measurements across Chrome, Brave, and Samsung Internet are marked `PHYSICAL_DEVICE_TEST_REQUIRED` until tested on physical handsets.
