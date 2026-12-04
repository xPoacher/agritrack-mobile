import { appSchema, tableSchema } from '@nozbe/watermelondb';

export const mySchema = appSchema({
  version: 6,
  tables: [
    tableSchema({
      name: 'crop_cycles',
      columns: [
        { name: 'crop_type', type: 'string' },
        { name: 'expected_yield', type: 'number' },
        { name: 'quantity_available', type: 'number' },
        { name: 'harvest_status', type: 'string' },
        { name: 'location', type: 'string' },
        { name: 'date_planted', type: 'number' },
        { name: 'estimated_harvest_date', type: 'number', isOptional: true },
        { name: 'farmer_id', type: 'string' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),
    tableSchema({
      name: 'offers',
      columns: [
        { name: 'crop_id', type: 'string' },
        { name: 'buyer_email', type: 'string' },
        { name: 'company_name', type: 'string' },
        { name: 'offered_price_per_kg', type: 'number' },
        { name: 'requested_kg', type: 'number', isOptional: true },
        { name: 'status', type: 'string' },
      ],
    }),
  ],
});
