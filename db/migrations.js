import { schemaMigrations, addColumns } from '@nozbe/watermelondb/Schema/migrations';

export const migrations = schemaMigrations({
  migrations: [
    {
      toVersion: 5,
      steps: [
        addColumns({
          table: 'crop_cycles',
          columns: [{ name: 'estimated_harvest_date', type: 'number', isOptional: true }],
        }),
      ],
    },
  ],
});