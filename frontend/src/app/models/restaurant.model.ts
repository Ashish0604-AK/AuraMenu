export interface Restaurant {
  id: string;
  name: string;
  logo: string;
  photo?: string;
  coverImage: string;
  address: string;
  phone: string;
  email: string;
  openingHours: string;
  cuisineType: string;
  rating: number;
  socialLinks?: {
    instagram?: string;
    facebook?: string;
    twitter?: string;
  };
}
