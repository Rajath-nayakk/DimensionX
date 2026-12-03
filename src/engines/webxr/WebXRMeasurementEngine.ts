import * as THREE from 'three';
import type { Point3D, TrackingQualityState } from '../../types/measurement';
import {
  EndpointSampleBuffer,
  PoseStabilityTracker,
  evaluateTrackingQuality,
} from '../tracking/stabilizer';
import { euclideanDistance3D } from '../geometry/spatialMath';

export interface WebXRStateSnapshot {
  sessionActive: boolean;
  trackingState: TrackingQualityState;
  hasHitSurface: boolean;
  reticlePoint: Point3D | null;
  liveDistanceMeters: number | null;
  sampleSpreadMeters: number;
  sampleCount: number;
  depthSensingActive: boolean;
  anchorSupported: boolean;
  stabilityScore: number;
}

export interface WebXREngineCallbacks {
  onStateChange: (snapshot: WebXRStateSnapshot) => void;
  onSessionEnded: (reason: string) => void;
  onError: (message: string) => void;
}

/**
 * Genuine WebXR spatial measurement engine powered by Three.js, WebXR Hit-Test API,
 * optional Anchors, optional Depth Sensing, and DOM Overlay.
 */
export class WebXRMeasurementEngine {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private reticle: THREE.Mesh | null = null;
  private markerGroup: THREE.Group | null = null;

  private session: XRSession | null = null;
  private referenceSpace: XRReferenceSpace | null = null;
  private viewerSpace: XRReferenceSpace | null = null;
  private hitTestSource: XRHitTestSource | null = null;

  private readonly sampleBuffer = new EndpointSampleBuffer();
  private readonly poseTracker = new PoseStabilityTracker();
  private readonly callbacks: WebXREngineCallbacks;

  private placedPoints: Point3D[] = [];
  private activeSegmentStart: Point3D | null = null;
  private lastReticlePoint: Point3D | null = null;
  private depthActive = false;
  private anchorSupported = false;
  private disposed = false;

  constructor(callbacks: WebXREngineCallbacks) {
    this.callbacks = callbacks;
  }

  async startSession(overlayElement: HTMLElement, requestDepth: boolean): Promise<void> {
    if (!navigator.xr) {
      throw new Error('WebXR is not available in this browser');
    }

    const optionalFeatures: string[] = ['dom-overlay', 'anchors', 'local-floor'];
    if (requestDepth) {
      optionalFeatures.push('depth-sensing');
    }

    const sessionInit: XRSessionInit = {
      requiredFeatures: ['hit-test'],
      optionalFeatures,
      domOverlay: { root: overlayElement },
      ...(requestDepth
        ? {
            depthSensing: {
              usagePreference: ['cpu-optimized', 'gpu-optimized'],
              dataFormatPreference: ['luminance-alpha', 'float32'],
            },
          }
        : {}),
    } as XRSessionInit;

    const session = await navigator.xr.requestSession('immersive-ar', sessionInit);
    this.session = session;
    this.disposed = false;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 50);

    const light = new THREE.HemisphereLight(0xffffff, 0x334155, 1.1);
    this.scene.add(light);

    this.markerGroup = new THREE.Group();
    this.scene.add(this.markerGroup);

    const reticleGeom = new THREE.RingGeometry(0.018, 0.028, 32).rotateX(-Math.PI / 2);
    const reticleMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide });
    this.reticle = new THREE.Mesh(reticleGeom, reticleMat);
    this.reticle.matrixAutoUpdate = false;
    this.reticle.visible = false;
    this.scene.add(this.reticle);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.xr.enabled = true;

    await this.renderer.xr.setSession(session);

    try {
      this.referenceSpace = await session.requestReferenceSpace('local-floor');
    } catch {
      this.referenceSpace = await session.requestReferenceSpace('local');
    }

    this.viewerSpace = await session.requestReferenceSpace('viewer');
    if (session.requestHitTestSource) {
      this.hitTestSource =
        (await session.requestHitTestSource({ space: this.viewerSpace })) ?? null;
    }

    this.depthActive = Boolean(
      (session as XRSession & { depthUsage?: string }).depthUsage,
    );
    this.anchorSupported = typeof XRFrame !== 'undefined' && 'createAnchor' in XRFrame.prototype;

    session.addEventListener('end', this.handleSessionEnd);

    this.renderer.setAnimationLoop(this.onXRFrame);
  }

  private handleSessionEnd = (): void => {
    this.cleanupResources();
    this.callbacks.onSessionEnded('WebXR session ended');
  };

  private onXRFrame = (timestampMs: number, frame?: XRFrame): void => {
    if (this.disposed || !frame || !this.session || !this.referenceSpace || !this.renderer) {
      return;
    }

    const viewerPose = frame.getViewerPose(this.referenceSpace);
    let stabilityScore = 1;
    if (viewerPose) {
      const p = viewerPose.transform.position;
      const poseRes = this.poseTracker.recordPose({ x: p.x, y: p.y, z: p.z }, timestampMs);
      stabilityScore = poseRes.stabilityScore;
    }

    let hasHitSurface = false;
    let stabilizedPoint: Point3D | null = null;
    let spreadMeters = 0;

    if (this.hitTestSource && this.reticle) {
      const hitResults = frame.getHitTestResults(this.hitTestSource);
      if (hitResults.length > 0) {
        const hit = hitResults[0]!;
        const pose = hit.getPose(this.referenceSpace);
        if (pose) {
          hasHitSurface = true;
          this.reticle.visible = true;
          this.reticle.matrix.fromArray(pose.transform.matrix);

          // Extract surface normal (local +Y axis from transform matrix column 1)
          const m = pose.transform.matrix;
          const normal: Point3D = { x: m[4] ?? 0, y: m[5] ?? 1, z: m[6] ?? 0 };
          const pos = pose.transform.position;
          this.sampleBuffer.push({
            point: { x: pos.x, y: pos.y, z: pos.z },
            normal,
            timestampMs,
          });

          const stab = this.sampleBuffer.getStabilized();
          if (stab) {
            stabilizedPoint = stab.point;
            spreadMeters = stab.spreadMeters;
            this.lastReticlePoint = stab.point;
          }
        }
      } else {
        this.reticle.visible = false;
      }
    }

    const trackingState = evaluateTrackingQuality({
      sessionActive: true,
      hasViewerPose: Boolean(viewerPose),
      hasHitTestResult: hasHitSurface,
      stabilityScore,
      bufferSampleCount: this.sampleBuffer.count,
      bufferSpreadMeters: spreadMeters,
    });

    if (this.reticle?.material instanceof THREE.MeshBasicMaterial) {
      this.reticle.material.color.setHex(
        trackingState === 'stable-tracking'
          ? 0x10b981
          : trackingState === 'unstable-tracking' || trackingState === 'move-device-slowly'
            ? 0xf59e0b
            : 0x22d3ee,
      );
    }

    const liveDistanceMeters =
      this.activeSegmentStart && stabilizedPoint
        ? euclideanDistance3D(this.activeSegmentStart, stabilizedPoint)
        : null;

    this.callbacks.onStateChange({
      sessionActive: true,
      trackingState,
      hasHitSurface,
      reticlePoint: stabilizedPoint,
      liveDistanceMeters,
      sampleSpreadMeters: spreadMeters,
      sampleCount: this.sampleBuffer.count,
      depthSensingActive: this.depthActive,
      anchorSupported: this.anchorSupported,
      stabilityScore,
    });

    if (this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  };

  /**
   * Captures the currently stabilized reticle coordinate as a measurement endpoint.
   */
  capturePoint(): Point3D | null {
    const stab = this.sampleBuffer.getStabilized();
    const point = stab?.point ?? this.lastReticlePoint;
    if (!point) return null;

    this.placedPoints.push(point);
    this.addPointVisual(point);

    if (!this.activeSegmentStart) {
      this.activeSegmentStart = point;
    } else {
      this.addLineVisual(this.activeSegmentStart, point);
      this.activeSegmentStart = point;
    }

    if (navigator.vibrate) {
      navigator.vibrate(18);
    }
    return point;
  }

  undoLastPoint(): void {
    if (this.placedPoints.length === 0) return;
    this.placedPoints.pop();
    this.activeSegmentStart = this.placedPoints[this.placedPoints.length - 1] ?? null;
    this.rebuildVisuals();
  }

  resetPoints(): void {
    this.placedPoints = [];
    this.activeSegmentStart = null;
    this.sampleBuffer.clear();
    this.rebuildVisuals();
  }

  getPlacedPoints(): Point3D[] {
    return [...this.placedPoints];
  }

  private addPointVisual(p: Point3D): void {
    if (!this.markerGroup) return;
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.012, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
    );
    sphere.position.set(p.x, p.y, p.z);
    this.markerGroup.add(sphere);
  }

  private addLineVisual(p1: Point3D, p2: Point3D): void {
    if (!this.markerGroup) return;
    const geom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(p1.x, p1.y, p1.z),
      new THREE.Vector3(p2.x, p2.y, p2.z),
    ]);
    const line = new THREE.Line(
      geom,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, linewidth: 2 }),
    );
    this.markerGroup.add(line);
  }

  private rebuildVisuals(): void {
    if (!this.markerGroup) return;
    while (this.markerGroup.children.length > 0) {
      const child = this.markerGroup.children[0]!;
      this.markerGroup.remove(child);
      if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    }
    for (let i = 0; i < this.placedPoints.length; i++) {
      this.addPointVisual(this.placedPoints[i]!);
      if (i > 0) {
        this.addLineVisual(this.placedPoints[i - 1]!, this.placedPoints[i]!);
      }
    }
  }

  async stopSession(): Promise<void> {
    if (this.session) {
      try {
        await this.session.end();
      } catch {
        this.cleanupResources();
      }
    } else {
      this.cleanupResources();
    }
  }

  private cleanupResources(): void {
    this.disposed = true;
    if (this.hitTestSource) {
      try {
        this.hitTestSource.cancel();
      } catch {
        // Ignore already-canceled source
      }
      this.hitTestSource = null;
    }
    if (this.session) {
      this.session.removeEventListener('end', this.handleSessionEnd);
      this.session = null;
    }
    if (this.renderer) {
      this.renderer.setAnimationLoop(null);
      this.renderer.dispose();
      this.renderer = null;
    }
    if (this.scene) {
      this.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      this.scene = null;
    }
    this.reticle = null;
    this.markerGroup = null;
    this.camera = null;
    this.referenceSpace = null;
    this.viewerSpace = null;
    this.sampleBuffer.clear();
    this.poseTracker.reset();
  }
}
