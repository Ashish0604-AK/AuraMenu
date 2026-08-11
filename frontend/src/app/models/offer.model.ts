export interface Offer {
  id: string;
  restaurantId: string;
  title: string;
  description: string;
  discountCode?: string;
  imageUrl?: string;
  discountPercentage?: number;
  bannerColor?: string;
}
