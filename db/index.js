import { Database } from '@nozbe/watermelondb';
import SQLiteAdapter from '@nozbe/watermelondb/adapters/sqlite';
import schema from './schema';
import CropCycle from './CropCycle';

const adapter = new SQLiteAdapter({
  schema: schema,
  jsi: false,
  onSetUpError: error => { console.error("Database failed to load", error) }
});

export const database = new Database({
  adapter,
  modelClasses: [CropCycle],
});