import { Model } from '@nozbe/watermelondb';
import { field } from '@nozbe/watermelondb/decorators';

export default class Offer extends Model {
  static table = 'offers';

  @field('crop_id') cropId;
  @field('buyer_email') buyerEmail;
  @field('company_name') companyName;
  @field('offered_price_per_kg') offeredPricePerKg;
  @field('requested_kg') requestedKg;
  @field('status') status;
}
