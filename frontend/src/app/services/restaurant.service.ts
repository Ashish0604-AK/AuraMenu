import { Injectable, signal } from '@angular/core';
import { Restaurant } from '../models/restaurant.model';
import { MOCK_RESTAURANTS } from '../mock-data/restaurant.data';

@Injectable({
  providedIn: 'root'
})
export class RestaurantService {
  private restaurantsList = signal<Restaurant[]>(MOCK_RESTAURANTS);
  activeRestaurantId = signal<string>('r1');

  getRestaurants() {
    return this.restaurantsList.asReadonly();
  }

  getRestaurantById(id: string): Restaurant | undefined {
    return this.restaurantsList().find(r => r.id === id);
  }

  getActiveRestaurant() {
    return this.restaurantsList().find(r => r.id === this.activeRestaurantId());
  }

  updateRestaurant(id: string, updated: Partial<Restaurant>) {
    this.restaurantsList.update(list => 
      list.map(r => r.id === id ? { ...r, ...updated } : r)
    );
  }

  addRestaurant(restaurant: Omit<Restaurant, 'id'>): Restaurant {
    const newRestaurant: Restaurant = {
      ...restaurant,
      id: 'r' + (this.restaurantsList().length + 1)
    };
    this.restaurantsList.update(list => [...list, newRestaurant]);
    return newRestaurant;
  }
}
