import type { DeviceCapabilities, MeasurementMode } from '../../types/measurement';
import type { BrowserCategory, CapabilityTier } from '../../types/analytics';

/**
 * Detects coarse browser family without creating invasive browser fingerprints.
 */
export function detectCoarseBrowserCategory(userAgent: string): BrowserCategory {
  const ua = userAgent.toLowerCase();
  if (ua.includes('samsungbrowser')) return 'Samsung Internet';
  if (ua.includes('edg/') || ua.includes('edga/') || ua.includes('edgios/')) return 'Edge';
  if (ua.includes('firefox') || ua.includes('fxios')) return 'Firefox';
  if ((navigator as unknown as { brave?: unknown }).brave) return 'Brave';
  if (ua.includes('chrome') || ua.includes('crios')) return 'Chrome';
  if (ua.includes('safari')) return 'Safari';
  return 'Other';
}

export function detectDeviceFormFactor(viewportWidth: number): 'mobile' | 'tablet' | 'desktop' {
  if (viewportWidth < 640) return 'mobile';
  if (viewportWidth < 1024) return 'tablet';
  return 'desktop';
}

export function checkWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

export async function probeCameraPermission(): Promise<
  'granted' | 'denied' | 'prompt' | 'unknown'
> {
  try {
    if (!navigator.permissions?.query) return 'unknown';
    const status = await navigator.permissions.query({
      name: 'camera' as PermissionName,
    });
    if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
      return status.state;
    }
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * Performs runtime capability detection for WebXR AR, hit-testing, depth sensing,
 * camera APIs, DeviceOrientation, WebGL, IndexedDB, and PWA installability.
 */
export async function detectDeviceCapabilities(): Promise<DeviceCapabilities> {
  const isSecureContext = Boolean(window.isSecureContext);
  const hasCameraApi = Boolean(navigator.mediaDevices?.getUserMedia);
  const cameraPermission = await probeCameraPermission();
  const hasWebXR = Boolean(navigator.xr);
  const supportsWebGL = checkWebGLSupport();
  const supportsIndexedDB = typeof window.indexedDB !== 'undefined';
  const supportsDeviceOrientation = typeof window.DeviceOrientationEvent !== 'undefined';
  const supportsPWAInstall =
    'serviceWorker' in navigator &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      'BeforeInstallPromptEvent' in window ||
      'onbeforeinstallprompt' in window);

  let supportsImmersiveAR = false;
  let supportsHitTest = false;
  let supportsAnchors = false;
  let supportsDepthSensing = false;
  let supportsDomOverlay = false;

  if (isSecureContext && navigator.xr?.isSessionSupported) {
    try {
      supportsImmersiveAR = await navigator.xr.isSessionSupported('immersive-ar');
      if (supportsImmersiveAR) {
        // Runtime feature availability indicators on XRSystem/XRSession prototypes
        supportsHitTest =
          typeof XRSession !== 'undefined' &&
          'requestHitTestSource' in XRSession.prototype;
        supportsAnchors =
          typeof XRFrame !== 'undefined' && 'createAnchor' in XRFrame.prototype;
        supportsDepthSensing =
          typeof XRFrame !== 'undefined' && 'getDepthInformation' in XRFrame.prototype;
        supportsDomOverlay = typeof document.documentElement !== 'undefined';
      }
    } catch {
      supportsImmersiveAR = false;
    }
  }

  const supportedModes: MeasurementMode[] = ['reference'];
  if (supportsImmersiveAR && supportsHitTest) {
    supportedModes.unshift('standard-ar');
    if (supportsDepthSensing) {
      supportedModes.unshift('advanced-ar');
    }
  }

  const recommendedMode: MeasurementMode = supportedModes[0] ?? 'reference';

  return {
    isSecureContext,
    hasCameraApi,
    cameraPermission,
    hasWebXR,
    supportsImmersiveAR,
    supportsHitTest,
    supportsAnchors,
    supportsDepthSensing,
    supportsDomOverlay,
    supportsDeviceOrientation,
    supportsWebGL,
    supportsIndexedDB,
    supportsPWAInstall,
    recommendedMode,
    supportedModes,
    checkedAt: new Date().toISOString(),
  };
}

export function capabilityTierFromCapabilities(caps: DeviceCapabilities): CapabilityTier {
  if (caps.recommendedMode === 'advanced-ar') return 'advanced-ar';
  if (caps.recommendedMode === 'standard-ar') return 'standard-ar';
  return 'reference-only';
}
