import { Model } from '@nozbe/watermelondb';
import { field, text } from '@nozbe/watermelondb/decorators';

export default class Offer extends Model {
  static table = 'offers';

  @text('crop_id') cropId;
  @text('buyer_email') buyerEmail;
  @text('company_name') companyName;
  @field('offered_price_per_kg') offeredPricePerKg;
  @text('status') status;
}