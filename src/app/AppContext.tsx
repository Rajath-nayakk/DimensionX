import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { DeviceCapabilities, LengthUnit, MeasurementMode } from '../types/measurement';
import { detectDeviceCapabilities } from '../engines/calibration/deviceCapabilities';
import { getActiveCalibrationFactor } from '../database/db';
import { analyticsClient, isAnalyticsOptedOut, setAnalyticsOptOut } from '../services/analyticsClient';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface AppContextValue {
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  unit: LengthUnit;
  setUnit: (unit: LengthUnit) => void;
  capabilities: DeviceCapabilities | null;
  refreshCapabilities: () => Promise<void>;
  selectedMode: MeasurementMode;
  setSelectedMode: (mode: MeasurementMode) => void;
  calibrationFactor: number;
  refreshCalibration: () => Promise<void>;
  canInstallPwa: boolean;
  isInstalledPwa: boolean;
  triggerPwaInstall: () => Promise<boolean>;
  analyticsOptOut: boolean;
  updateAnalyticsOptOut: (optOut: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const THEME_KEY = 'dimensionx_theme';
const UNIT_KEY = 'dimensionx_unit';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [unit, setUnitState] = useState<LengthUnit>(() => {
    try {
      const saved = localStorage.getItem(UNIT_KEY) as LengthUnit | null;
      return saved ?? 'cm';
    } catch {
      return 'cm';
    }
  });

  const [capabilities, setCapabilities] = useState<DeviceCapabilities | null>(null);
  const [selectedMode, setSelectedMode] = useState<MeasurementMode>('reference');
  const [calibrationFactor, setCalibrationFactor] = useState<number>(1.0);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalledPwa, setIsInstalledPwa] = useState<boolean>(false);
  const [analyticsOptOut, setAnalyticsOptOutState] = useState<boolean>(() => isAnalyticsOptedOut());

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setUnit = useCallback((next: LengthUnit) => {
    setUnitState(next);
    try {
      localStorage.setItem(UNIT_KEY, next);
    } catch {
      // Ignore storage error
    }
  }, []);

  const refreshCapabilities = useCallback(async () => {
    const caps = await detectDeviceCapabilities();
    setCapabilities(caps);
    setSelectedMode((prev) =>
      caps.supportedModes.includes(prev) ? prev : caps.recommendedMode,
    );
  }, []);

  const refreshCalibration = useCallback(async () => {
    try {
      const factor = await getActiveCalibrationFactor();
      setCalibrationFactor(factor);
    } catch {
      setCalibrationFactor(1.0);
    }
  }, []);

  useEffect(() => {
    void refreshCapabilities();
    void refreshCalibration();
  }, [refreshCapabilities, refreshCalibration]);

  useEffect(() => {
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
    setIsInstalledPwa(standalone);

    const onBeforeInstall = (e: Event): void => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = (): void => {
      setDeferredPrompt(null);
      setIsInstalledPwa(true);
      void analyticsClient.track('pwa_installed');
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const triggerPwaInstall = useCallback(async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return outcome === 'accepted';
  }, [deferredPrompt]);

  const updateAnalyticsOptOut = useCallback((optOut: boolean) => {
    setAnalyticsOptOut(optOut);
    setAnalyticsOptOutState(optOut);
  }, []);

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        unit,
        setUnit,
        capabilities,
        refreshCapabilities,
        selectedMode,
        setSelectedMode,
        calibrationFactor,
        refreshCalibration,
        canInstallPwa: deferredPrompt !== null,
        isInstalledPwa,
        triggerPwaInstall,
        analyticsOptOut,
        updateAnalyticsOptOut,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used inside AppProvider');
  return ctx;
}
