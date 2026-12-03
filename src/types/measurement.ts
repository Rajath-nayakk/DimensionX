export type LengthUnit = 'mm' | 'cm' | 'm' | 'in' | 'ft' | 'ft-in' | 'yd';

export type MeasurementMode = 'advanced-ar' | 'standard-ar' | 'reference';

export type TrackingQualityState =
  | 'initializing'
  | 'move-device-slowly'
  | 'scanning-surface'
  | 'ready-to-measure'
  | 'stable-tracking'
  | 'unstable-tracking'
  | 'insufficient-surface'
  | 'calibration-recommended'
  | 'unavailable';

export type ToolCategory =
  | 'ar-ruler'
  | 'height'
  | 'width'
  | 'object-dimensions'
  | 'area'
  | 'volume'
  | 'angle'
  | 'circle'
  | 'level'
  | 'human-height'
  | 'room-scanner'
  | 'fit-checker'
  | 'construction';

export interface Point2D {
  x: number;
  y: number;
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface DeviceCapabilities {
  isSecureContext: boolean;
  hasCameraApi: boolean;
  cameraPermission: 'granted' | 'denied' | 'prompt' | 'unknown';
  hasWebXR: boolean;
  supportsImmersiveAR: boolean;
  supportsHitTest: boolean;
  supportsAnchors: boolean;
  supportsDepthSensing: boolean;
  supportsDomOverlay: boolean;
  supportsDeviceOrientation: boolean;
  supportsWebGL: boolean;
  supportsIndexedDB: boolean;
  supportsPWAInstall: boolean;
  recommendedMode: MeasurementMode;
  supportedModes: MeasurementMode[];
  checkedAt: string;
}

export interface QualityMetadata {
  state: TrackingQualityState;
  sampleCount: number;
  spreadMeters?: number;
  poseStabilityScore?: number; // 0..1 derived purely from real WebXR pose deltas, never fabricated
  depthAssisted: boolean;
  anchorBacked: boolean;
  calibrationFactor: number;
  warnings: string[];
}

export interface SavedMeasurement {
  id?: number;
  uuid: string;
  name: string;
  projectId: string;
  projectName: string;
  tool: ToolCategory;
  mode: MeasurementMode | 'calculator' | 'sensor';
  primaryValueMeters: number;
  secondaryValueMeters?: number;
  tertiaryValueMeters?: number;
  areaSqMeters?: number;
  volumeCuMeters?: number;
  angleDegrees?: number;
  unit: LengthUnit;
  notes: string;
  quality?: QualityMetadata;
  imageDataUrl?: string; // Stored only on explicit user opt-in
  payload?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface MeasurementProject {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface RoomOpening {
  id: string;
  type: 'door' | 'window';
  wallIndex: number;
  widthMeters: number;
  heightMeters: number;
  label: string;
}

export interface RoomPlan {
  id: string;
  name: string;
  corners: Point2D[]; // In metres on floor plane
  ceilingHeightMeters: number;
  openings: RoomOpening[];
  createdAt: string;
}

export interface CalibrationProfile {
  id: string;
  name: string;
  scaleFactor: number; // Multiplier applied to raw AR/reference readings (default 1.0)
  referenceDistanceMeters?: number;
  measuredDistanceMeters?: number;
  updatedAt: string;
}
