import { appSchema, tableSchema } from '@nozbe/watermelondb';

export default appSchema({
  version: 3, // Bumped version for inventory & location fields
  tables: [
    tableSchema({
      name: 'crop_cycles',
      columns: [
        { name: 'crop_type', type: 'string' },
        { name: 'expected_yield', type: 'number' },
        { name: 'quantity_available', type: 'number' }, // Track current stock
        { name: 'harvest_status', type: 'string' },     // 'Planted', 'Harvested', 'Out of Stock'
        { name: 'location', type: 'string' },           // Farm location
        { name: 'date_planted', type: 'number' },
        { name: 'farmer_id', type: 'string' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ]
    }),
  ]
});