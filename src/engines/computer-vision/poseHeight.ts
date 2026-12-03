import type { Point2D } from '../../types/measurement';

export interface PoseHeightAssessment {
  fullBodyVisible: boolean;
  standingUpright: boolean;
  headTopNorm: Point2D;
  feetBaseNorm: Point2D;
  pixelSpanRatio: number;
  postureWarnings: string[];
}

/**
 * Evaluates MediaPipe Pose Landmarks (33 normalized landmarks) to extract head-to-heel
 * vertical span and posture checks without performing facial recognition or storing images.
 */
export function assessStandingPoseLandmarks(
  landmarks: Array<{ x: number; y: number; visibility?: number }>,
): PoseHeightAssessment | null {
  if (landmarks.length < 33) return null;

  const nose = landmarks[0]!;
  const leftEye = landmarks[2]!;
  const rightEye = landmarks[5]!;
  const leftShoulder = landmarks[11]!;
  const rightShoulder = landmarks[12]!;
  const leftHip = landmarks[23]!;
  const rightHip = landmarks[24]!;
  const leftHeel = landmarks[29]!;
  const rightHeel = landmarks[30]!;
  const leftFootIdx = landmarks[31]!;
  const rightFootIdx = landmarks[32]!;

  const keyVisibility = [
    nose.visibility ?? 1,
    leftShoulder.visibility ?? 1,
    rightShoulder.visibility ?? 1,
    leftHip.visibility ?? 1,
    rightHip.visibility ?? 1,
    Math.max(leftHeel.visibility ?? 0, leftFootIdx.visibility ?? 0),
    Math.max(rightHeel.visibility ?? 0, rightFootIdx.visibility ?? 0),
  ];
  const fullBodyVisible = keyVisibility.every((v) => v >= 0.45);

  const eyeY = (leftEye.y + rightEye.y) / 2;
  const shoulderY = (leftShoulder.y + rightShoulder.y) / 2;
  const hipY = (leftHip.y + rightHip.y) / 2;
  const feetY = Math.max(leftHeel.y, rightHeel.y, leftFootIdx.y, rightFootIdx.y);

  // Estimate crown slightly above nose-eye plane proportional to eye-to-shoulder distance
  const headOffset = Math.max(0.015, (shoulderY - eyeY) * 0.52);
  const crownY = Math.max(0, eyeY - headOffset);
  const headX = (leftEye.x + rightEye.x) / 2;
  const feetX = (leftHeel.x + rightHeel.x) / 2;

  const torsoLean = Math.abs((leftShoulder.x + rightShoulder.x) / 2 - (leftHip.x + rightHip.x) / 2);
  const standingUpright =
    fullBodyVisible && feetY > hipY && hipY > shoulderY && torsoLean < 0.12;

  const postureWarnings: string[] = [];
  if (!fullBodyVisible) {
    postureWarnings.push('Entire body from head to feet must be clearly visible inside the frame.');
  }
  if (torsoLean >= 0.12) {
    postureWarnings.push('Person appears tilted or leaning; stand upright facing the camera.');
  }
  if (crownY < 0.02 || feetY > 0.98) {
    postureWarnings.push('Step back slightly so head and feet have margin from frame edges.');
  }

  return {
    fullBodyVisible,
    standingUpright,
    headTopNorm: { x: headX, y: crownY },
    feetBaseNorm: { x: feetX, y: feetY },
    pixelSpanRatio: Math.max(0, feetY - crownY),
    postureWarnings,
  };
}

/**
 * Converts normalized/pixel vertical span into physical height ONLY when paired with
 * a verified scale (meters per image height) derived from a known coplanar reference object
 * or calibrated floor-plane geometry.
 */
export function estimateHeightFromCalibratedSpan(
  headPixelY: number,
  feetPixelY: number,
  metersPerPixelAtSubjectPlane: number,
): number {
  if (!Number.isFinite(metersPerPixelAtSubjectPlane) || metersPerPixelAtSubjectPlane <= 0) {
    throw new RangeError('Verified scale (metersPerPixelAtSubjectPlane) must be positive');
  }
  return Math.abs(feetPixelY - headPixelY) * metersPerPixelAtSubjectPlane;
}
