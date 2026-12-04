/**
 * Bridge to the native Android shell (assets/web inside the APK).
 * On the web this is a no-op, so every caller can treat it as optional.
 */

export type NativeVolume = { path: string; totalBytes: number; freeBytes: number; removable: boolean };

export type NativeApp = {
  label: string;
  package: string;
  apkBytes: number;
  system: boolean;
  installTime: number;
  lastUpdate: number;
};

export type NativeDevice = {
  source: string;
  manufacturer: string;
  model: string;
  device: string;
  androidVersion: string;
  sdk: number;
  securityPatch: string;
  screenWidth: number;
  screenHeight: number;
  density: number;
  refreshRate: number;
  totalRamBytes: number;
  availRamBytes: number;
  lowMemory: boolean;
  isLowRamDevice: boolean;
  internalTotalBytes: number;
  internalFreeBytes: number;
  internalUsedBytes: number;
  volumes: NativeVolume[];
  batteryLevel: number;
  chargeCounterMicroAh: number;
  currentNowMicroA: number;
  powerSaveMode: boolean;
  thermalStatus: string;
  network: {
    connected: boolean;
    wifi: boolean;
    cellular: boolean;
    vpn: boolean;
    metered: boolean;
    downstreamKbps: number;
  } | null;
  apps: NativeApp[];
  error?: string;
};

type NativeBridge = {
  readDevice: () => string;
  openStorageSettings: () => void;
  openAppListSettings: () => void;
  openBatterySettings: () => void;
  openDataUsageSettings: () => void;
  showToast: (message: string) => void;
};

declare global {
  interface Window {
    TidyNative?: NativeBridge;
  }
}

export function isNativeShell(): boolean {
  return typeof window !== "undefined" && Boolean(window.TidyNative);
}

export function readNativeDevice(): NativeDevice | null {
  if (!isNativeShell()) return null;
  try {
    const raw = window.TidyNative?.readDevice();
    if (!raw) return null;
    return JSON.parse(raw) as NativeDevice;
  } catch {
    return null;
  }
}

export function nativeOpen(
  screen: "storage" | "apps" | "battery" | "data",
): boolean {
  const bridge = window.TidyNative;
  if (!bridge) return false;
  if (screen === "storage") bridge.openStorageSettings();
  else if (screen === "apps") bridge.openAppListSettings();
  else if (screen === "battery") bridge.openBatterySettings();
  else bridge.openDataUsageSettings();
  return true;
}

export function nativeToast(message: string): boolean {
  if (!window.TidyNative) return false;
  window.TidyNative.showToast(message);
  return true;
}

export function bytesToGb(bytes: number): number {
  return bytes / 1024 ** 3;
}

export function gbLabel(bytes: number): string {
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  const mb = bytes / 1024 ** 2;
  return `${Math.round(mb)} MB`;
}
