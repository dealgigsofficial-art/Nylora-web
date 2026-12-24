import { useCallback, useEffect, useState } from 'react';

export type DataTier = 'normal' | 'low' | 'depleted';

export interface DataAllowanceState {
  allowanceMB: number;
  remainingMB: number;
  basicModeManual: boolean;
  networkSaveData: boolean;
  effectiveType: string;
  tier: DataTier;
  canSendText: boolean;
  canSendPhotos: boolean;
  canGenerateImages: boolean;
  canStreamReels: boolean;
  canAutoLoadUncachedVideo: boolean;
}

const STORAGE_KEY = 'nylora_data_allowance_v1';
const DEFAULT_ALLOWANCE_MB = 250;

interface StoredAllowance {
  allowanceMB: number;
  remainingMB: number;
  basicModeManual: boolean;
}

function readStored(): StoredAllowance {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredAllowance>;
      const allowanceMB = typeof parsed.allowanceMB === 'number' && parsed.allowanceMB > 0 ? parsed.allowanceMB : DEFAULT_ALLOWANCE_MB;
      const remainingMB =
        typeof parsed.remainingMB === 'number' ? Math.max(0, Math.min(allowanceMB, parsed.remainingMB)) : allowanceMB;
      return {
        allowanceMB,
        remainingMB,
        basicModeManual: Boolean(parsed.basicModeManual),
      };
    }
  } catch {
    // Ignore storage read failure
  }
  return {
    allowanceMB: DEFAULT_ALLOWANCE_MB,
    remainingMB: DEFAULT_ALLOWANCE_MB,
    basicModeManual: false,
  };
}

function writeStored(next: StoredAllowance) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota failure
  }
  window.dispatchEvent(new CustomEvent('nylora-data-allowance-change'));
}

function getNetworkHints(): { saveData: boolean; effectiveType: string } {
  if (typeof navigator === 'undefined') return { saveData: false, effectiveType: '4g' };
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return {
    saveData: Boolean(conn?.saveData),
    effectiveType: conn?.effectiveType || (navigator.onLine ? '4g' : 'offline'),
  };
}

function computeState(stored: StoredAllowance): DataAllowanceState {
  const net = getNetworkHints();
  const pct = stored.allowanceMB > 0 ? stored.remainingMB / stored.allowanceMB : 0;

  let tier: DataTier = 'normal';
  if (stored.remainingMB <= 0.05) {
    tier = 'depleted';
  } else if (stored.basicModeManual || net.saveData || net.effectiveType === '2g' || net.effectiveType === 'slow-2g' || pct <= 0.15) {
    tier = 'low';
  }

  const isDepleted = tier === 'depleted';
  const isLow = tier === 'low';

  return {
    allowanceMB: stored.allowanceMB,
    remainingMB: Number(stored.remainingMB.toFixed(1)),
    basicModeManual: stored.basicModeManual,
    networkSaveData: net.saveData,
    effectiveType: net.effectiveType,
    tier,
    canSendText: true, // Always allowed (queued via IndexedDB if completely offline)
    canSendPhotos: !isDepleted, // Allowed on normal & low data while basic allowance remains
    canGenerateImages: !isDepleted && !stored.basicModeManual,
    canStreamReels: !isDepleted && !isLow,
    canAutoLoadUncachedVideo: !isDepleted && !isLow,
  };
}

export function getDataAllowanceSnapshot(): DataAllowanceState {
  return computeState(readStored());
}

export function consumeDataAllowance(mb: number): DataAllowanceState {
  const cur = readStored();
  const next: StoredAllowance = {
    ...cur,
    remainingMB: Math.max(0, Number((cur.remainingMB - Math.max(0, mb)).toFixed(2))),
  };
  writeStored(next);
  return computeState(next);
}

export function setDataAllowanceConfig(patch: Partial<StoredAllowance>): DataAllowanceState {
  const cur = readStored();
  const allowanceMB = typeof patch.allowanceMB === 'number' && patch.allowanceMB > 0 ? patch.allowanceMB : cur.allowanceMB;
  const remainingMB =
    typeof patch.remainingMB === 'number'
      ? Math.max(0, Math.min(allowanceMB, patch.remainingMB))
      : Math.min(allowanceMB, cur.remainingMB);
  const next: StoredAllowance = {
    allowanceMB,
    remainingMB,
    basicModeManual: typeof patch.basicModeManual === 'boolean' ? patch.basicModeManual : cur.basicModeManual,
  };
  writeStored(next);
  return computeState(next);
}

export function useDataAllowance() {
  const [state, setState] = useState<DataAllowanceState>(() => computeState(readStored()));

  useEffect(() => {
    const sync = () => setState(computeState(readStored()));
    const conn = (navigator as Navigator & { connection?: EventTarget }).connection;
    window.addEventListener('nylora-data-allowance-change', sync);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    conn?.addEventListener?.('change', sync);
    return () => {
      window.removeEventListener('nylora-data-allowance-change', sync);
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
      conn?.removeEventListener?.('change', sync);
    };
  }, []);

  const consume = useCallback((mb: number) => setState(consumeDataAllowance(mb)), []);
  const configure = useCallback((patch: Partial<StoredAllowance>) => setState(setDataAllowanceConfig(patch)), []);

  return { dataState: state, consume, configure };
}
