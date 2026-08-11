import { Injectable, signal } from '@angular/core';
import { Category } from '../models/category.model';
import { MOCK_CATEGORIES } from '../mock-data/restaurant.data';

@Injectable({
  providedIn: 'root'
})
export class CategoryService {
  private categoriesList = signal<Category[]>(MOCK_CATEGORIES);

  getCategoriesForRestaurant(restaurantId: string): Category[] {
    return this.categoriesList()
      .filter(c => c.restaurantId === restaurantId)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  }

  addCategory(category: Omit<Category, 'id'>): Category {
    const newCategory: Category = {
      ...category,
      id: 'c' + (this.categoriesList().length + 1),
      sortOrder: this.categoriesList().length + 1
    };
    this.categoriesList.update(list => [...list, newCategory]);
    return newCategory;
  }

  updateCategory(id: string, name: string, icon?: string) {
    this.categoriesList.update(list =>
      list.map(c => c.id === id ? { ...c, name, icon } : c)
    );
  }

  deleteCategory(id: string) {
    this.categoriesList.update(list => list.filter(c => c.id !== id));
  }

  reorderCategories(reordered: Category[]) {
    // Re-assign sort orders
    const updated = reordered.map((c, index) => ({ ...c, sortOrder: index + 1 }));
    this.categoriesList.update(list => {
      const rest = list.filter(c => c.restaurantId !== reordered[0]?.restaurantId);
      return [...rest, ...updated];
    });
  }
}
