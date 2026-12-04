import { Database } from '@nozbe/watermelondb';
import SQLiteAdapter from '@nozbe/watermelondb/adapters/sqlite';
import { mySchema } from './schema';
import { migrations } from './migrations';
import CropCycle from './CropCycle';
import Offer from '../src/models/Offer';

const adapter = new SQLiteAdapter({
  schema: mySchema,
  migrations,
  jsi: false,
  onSetUpError: (error) => {
    console.error('Database failed to load', error);
  },
});

export const database = new Database({
  adapter,
  modelClasses: [CropCycle, Offer],
});