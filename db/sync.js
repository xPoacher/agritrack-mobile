import { synchronize } from '@nozbe/watermelondb/sync'
import { database } from './index'

export async function syncData() {
  try {
    await synchronize({
      database,
      pullChanges: async ({ lastPulledAt }) => {
        // Updated to use the Android emulator loopback IP
        const response = await fetch(`http://10.0.2.2:3000/sync/pull?lastPulledAt=${lastPulledAt || 0}`);
        if (!response.ok) throw new Error('Failed to pull');
        
        const { changes, timestamp } = await response.json();
        return { changes, timestamp };
      },
      pushChanges: async ({ changes, lastPulledAt }) => {
        // Updated to use the Android emulator loopback IP
        const response = await fetch(`http://10.0.2.2:3000/sync/push`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ changes, lastPulledAt }),
        });
        
        if (!response.ok) throw new Error('Failed to push');
      },
    });
    alert('Sync successful!');
  } catch (error) {
    console.error('Sync failed:', error);
    alert('Network request failed. Check server.');
  }
}