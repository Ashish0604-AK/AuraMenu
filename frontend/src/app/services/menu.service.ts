import { Injectable, signal } from '@angular/core';
import { MenuItem } from '../models/menu-item.model';
import { MOCK_MENU_ITEMS } from '../mock-data/restaurant.data';

@Injectable({
  providedIn: 'root'
})
export class MenuService {
  private menuItemsList = signal<MenuItem[]>(MOCK_MENU_ITEMS);

  getMenuItemsForCategories(categoryIds: string[]): MenuItem[] {
    return this.menuItemsList().filter(item => categoryIds.includes(item.categoryId));
  }

  getMenuItemsForCategory(categoryId: string): MenuItem[] {
    return this.menuItemsList().filter(item => item.categoryId === categoryId);
  }

  addMenuItem(item: Omit<MenuItem, 'id'>): MenuItem {
    const newItem: MenuItem = {
      ...item,
      id: 'm' + (this.menuItemsList().length + 1)
    };
    this.menuItemsList.update(list => [...list, newItem]);
    return newItem;
  }

  updateMenuItem(id: string, updated: Partial<MenuItem>) {
    this.menuItemsList.update(list =>
      list.map(item => item.id === id ? { ...item, ...updated } : item)
    );
  }

  deleteMenuItem(id: string) {
    this.menuItemsList.update(list => list.filter(item => item.id !== id));
  }

  toggleAvailability(id: string) {
    this.menuItemsList.update(list =>
      list.map(item => item.id === id ? { ...item, isAvailable: !item.isAvailable } : item)
    );
  }
}
