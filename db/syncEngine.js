import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { synchronize } from '@nozbe/watermelondb/sync';
import { database } from './index';
import { API_BASE_URL } from '../config';

let isSyncRunning = false;
let pendingResync = false;
const listeners = new Set();

function notifyListeners(event) {
  listeners.forEach((cb) => {
    try {
      cb(event);
    } catch {}
  });
}

export function subscribeSyncEvents(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export async function syncData() {
  if (isSyncRunning) {
    pendingResync = true;
    return { ok: false, skipped: true, error: 'Sync already in progress' };
  }
  const token = await AsyncStorage.getItem('farmer_token');
  if (!token) return { ok: false, error: 'SESSION_EXPIRED' };

  const net = await NetInfo.fetch();
  if (!net.isConnected || net.isInternetReachable === false) {
    return { ok: false, offline: true, error: 'Device offline' };
  }

  isSyncRunning = true;
  notifyListeners({ status: 'syncing' });

  try {
    await synchronize({
      database,
      pullChanges: async ({ lastPulledAt }) => {
        const res = await fetch(`${API_BASE_URL}/sync/pull?lastPulledAt=${lastPulledAt || 0}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) throw new Error('SESSION_EXPIRED');
        if (!res.ok) throw new Error(await res.text());
        const { changes, timestamp } = await res.json();
        return { changes, timestamp };
      },
      pushChanges: async ({ changes, lastPulledAt }) => {
        const res = await fetch(`${API_BASE_URL}/sync/push`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ changes, lastPulledAt }),
        });
        if (res.status === 401) throw new Error('SESSION_EXPIRED');
        if (!res.ok) throw new Error(await res.text());
      },
    });
    const result = { ok: true, syncedAt: Date.now() };
    notifyListeners({ status: 'synced', ...result });
    return result;
  } catch (error) {
    const result = { ok: false, error: error.message || 'Network error' };
    notifyListeners({ status: 'error', ...result });
    return result;
  } finally {
    isSyncRunning = false;
    if (pendingResync) {
      pendingResync = false;
      setTimeout(() => syncData(), 800);
    }
  }
}

export function startAutoSync() {
  let debounceTimer = null;
  const triggerDebouncedSync = (delay = 1200) => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      syncData();
    }, delay);
  };

  // Initial sync on startup
  triggerDebouncedSync(500);

  // Sync automatically whenever device comes online
  const unsubscribeNet = NetInfo.addEventListener((state) => {
    if (state.isConnected && state.isInternetReachable !== false) {
      triggerDebouncedSync(600);
    }
  });

  // Sync automatically whenever local crops or offers change
  const dbSubscription = database
    .withChangesForTables(['crop_cycles', 'offers'])
    .subscribe(() => {
      triggerDebouncedSync(1200);
    });

  // Sync when app returns to foreground
  const appStateSub = AppState.addEventListener('change', (nextState) => {
    if (nextState === 'active') {
      triggerDebouncedSync(500);
    }
  });

  // Periodic background poll every 25s while online so new buyer offers appear automatically
  const intervalId = setInterval(() => {
    syncData();
  }, 25000);

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    unsubscribeNet();
    dbSubscription.unsubscribe();
    appStateSub.remove();
    clearInterval(intervalId);
  };
}
