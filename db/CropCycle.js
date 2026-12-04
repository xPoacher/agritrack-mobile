import { Model } from '@nozbe/watermelondb';
import { field, date, writer } from '@nozbe/watermelondb/decorators';

export default class CropCycle extends Model {
  static table = 'crop_cycles';

  @field('crop_type') cropType;
  @field('expected_yield') expectedYield;
  @field('quantity_available') quantityAvailable;
  @field('harvest_status') harvestStatus;
  @field('location') location;
  @date('date_planted') datePlanted;
  @date('estimated_harvest_date') estimatedHarvestDate;
  @field('farmer_id') farmerId;

  @date('created_at') createdAt;
  @date('updated_at') updatedAt;

  @writer async markOutOfStock() {
    await this.update((crop) => {
      crop.quantityAvailable = 0;
      crop.harvestStatus = 'Out of Stock';
    });
  }

  @writer async reduceStock(amount) {
    await this.update((crop) => {
      crop.quantityAvailable = Math.max(0, (crop.quantityAvailable ?? crop.expectedYield) - amount);
      if (crop.quantityAvailable === 0) crop.harvestStatus = 'Out of Stock';
    });
  }

  @writer async addStock(amount) {
    await this.update((crop) => {
      crop.quantityAvailable = (crop.quantityAvailable ?? crop.expectedYield) + amount;
      if (crop.quantityAvailable > 0 && crop.harvestStatus === 'Out of Stock') {
        crop.harvestStatus = 'Harvested';
      }
    });
  }
}