import { Injectable, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, of, map, forkJoin } from 'rxjs';
import { environment } from '../environments/environment';
import { MenuItem } from '../models/menu-item.model';
import { ApiResponse } from '../models/api-response.model';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class MenuService {
  private http = inject(HttpClient);
  private menuItemsList = signal<MenuItem[]>([]);
  private localAddedItems: MenuItem[] = [];

  constructor() {
    this.loadLocalItems();
  }

  private loadLocalItems() {
    try {
      const stored = localStorage.getItem('aura_added_dishes');
      if (stored) {
        this.localAddedItems = JSON.parse(stored);
        if (Array.isArray(this.localAddedItems) && this.localAddedItems.length > 0) {
          this.menuItemsList.set(this.localAddedItems);
        }
      }
    } catch (e) {
      console.warn('Could not read local added items from storage', e);
    }
  }

  private saveLocalItems() {
    try {
      localStorage.setItem('aura_added_dishes', JSON.stringify(this.localAddedItems));
    } catch (e) {
      console.warn('Could not save local added items to storage', e);
    }
  }

  private authService = inject(AuthService);

  getMenuItemsForCategories(categoryIds: string[]): Observable<MenuItem[]> {
    const rId = this.authService.currentUser()?.restaurantId || '1';
    // fetch per category and combine
    const calls = categoryIds.map(catId =>
      this.http.get<ApiResponse<any[]>>(
        `${environment.apiUrl}/restaurants/${rId}/menu-items/category/${catId}`
      ).pipe(
        map(res => (res?.data || []).map((i: any) => this.addMenuItem(i))),
        catchError(() => of([]))
      )
    );
    return forkJoin(calls).pipe(
      map(results => results.flat())
    );
  }

  getMenuItemsForCategory(categoryId: string): MenuItem[] {
    const cleanId = String(categoryId).toLowerCase().replace(/^c/, '');
    return this.menuItemsList().filter(item => {
      const itemCatId = String(item.categoryId).toLowerCase().replace(/^c/, '');
      return itemCatId === cleanId || item.categoryId === categoryId;
    });
  }

  setMenuItems(items: MenuItem[]): void {
    this.menuItemsList.set(items);
  }

  fetchMenuItems(restaurantId: string): Observable<MenuItem[]> {
    const numericId = parseInt(restaurantId, 10) ;
    if (!numericId) return of([]);
    return this.http.get<ApiResponse<any[]>>(
      `${environment.apiUrl}/public/restaurants/${numericId}/menu`
    ).pipe(
      map(res => {
        if (res?.success && Array.isArray(res.data)) {
          const mapped: MenuItem[] = res.data.map((item: any) => ({
            id:          String(item.id),
            categoryId:  String(item.category?.id || item.categoryId || ''),
            name:        item.name,
            price:       Number(item.price),
            description: item.description || '',
            image:       item.imageUrl || item.image || '',
            isAvailable: item.isAvailable ?? true,
            isVeg:       item.vegNonveg === 'VEG' || item.vegNonveg === 'VEGAN',
            isPopular:   item.isPopular || false,
            spicyLevel:  item.spiceLevel || 0
          }));
          this.menuItemsList.set(mapped);
          return mapped;
        }
        return this.menuItemsList();
      }),
      catchError(err => {
        console.warn('fetchMenuItems error:', err.message);
        return of(this.menuItemsList());
      })
    );
  }

  addMenuItem(item: Omit<MenuItem, 'id'>): MenuItem {
    const newItemId = 'm_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    const newItem: MenuItem = {
      ...item,
      id: newItemId
    };

    // Store in local array, localStorage, and signal
    this.localAddedItems.push(newItem);
    this.saveLocalItems();
    this.menuItemsList.update(list => [...list, newItem]);

    const restId = parseInt(this.authService.currentUser()?.restaurantId || '1', 10);
    let parsedCatId = parseInt(String(item.categoryId).replace(/^c_?/, ''), 10);
    const numericCatId = (!isNaN(parsedCatId) && parsedCatId <= 2147483647) ? parsedCatId : 1;
    // Only send imageUrl if it's a real URL, never send base64 to backend
    const imageUrl = item.image && !item.image.startsWith('data:') ? item.image : '';
    const body = {
      categoryId: numericCatId,
      name: item.name,
      description: item.description,
      price: item.price,
      vegNonveg: item.isVeg ? 'VEG' : 'NON_VEG',
      isAvailable: item.isAvailable,
      isPopular: item.isPopular,
      spiceLevel: item.spicyLevel,
      imageUrl: imageUrl
    };

    this.http.post<ApiResponse<any>>(`${environment.apiUrl}/restaurants/${restId}/menu-items`, body)
      .pipe(catchError(() => of(null)))
      .subscribe((res: ApiResponse<any> | null) => {
        if (res && res.success && res.data && res.data.id) {
          const serverId = String(res.data.id);
          newItem.id = serverId;
          this.menuItemsList.update(list =>
            list.map(i => i.id === newItemId ? { ...i, id: serverId } : i)
          );
          this.saveLocalItems();
        }
      });

    return newItem;
  }

  updateMenuItem(id: string, updated: Partial<MenuItem>) {
    this.menuItemsList.update(list =>
      list.map(item => item.id === id ? { ...item, ...updated } : item)
    );

    this.localAddedItems = this.localAddedItems.map(item =>
      item.id === id ? { ...item, ...updated } : item
    );
    this.saveLocalItems();

    const numericId = parseInt(id.replace(/^m_?/, ''), 10);
    if (!isNaN(numericId)) {
      const restId = parseInt(this.authService.currentUser()?.restaurantId || '1', 10);
      const target = this.menuItemsList().find(i => i.id === id);
      if (target) {
        const imageUrl = target.image && !target.image.startsWith('data:') ? target.image : undefined;
        const body: any = {
          categoryId: parseInt(String(target.categoryId).replace(/^c/, ''), 10) || 1,
          name: target.name,
          description: target.description,
          price: target.price,
          vegNonveg: target.isVeg ? 'VEG' : 'NON_VEG',
          isAvailable: target.isAvailable
        };
        if (imageUrl) body['imageUrl'] = imageUrl;
        this.http.put<ApiResponse<any>>(`${environment.apiUrl}/restaurants/${restId}/menu-items/${numericId}`, body)
          .pipe(catchError(() => of(null)))
          .subscribe();
      }
    }
  }

  deleteMenuItem(id: string) {
    this.menuItemsList.update(list => list.filter(item => item.id !== id));
    this.localAddedItems = this.localAddedItems.filter(item => item.id !== id);
    this.saveLocalItems();

    const numericId = parseInt(id.replace(/^m_?/, ''), 10);
    if (!isNaN(numericId)) {
      const restId = parseInt(this.authService.currentUser()?.restaurantId || '1', 10);
      this.http.delete<ApiResponse<any>>(`${environment.apiUrl}/restaurants/${restId}/menu-items/${numericId}`)
        .pipe(catchError(() => of(null)))
        .subscribe();
    }
  }

  toggleAvailability(id: string) {
    this.menuItemsList.update(list =>
      list.map(item => {
        if (item.id === id) {
          const next = !item.isAvailable;
          const numericId = parseInt(id.replace(/^m_?/, ''), 10);
          if (!isNaN(numericId)) {
            this.http.patch<ApiResponse<any>>(`${environment.apiUrl}/restaurants/${parseInt(this.authService.currentUser()?.restaurantId || '1', 10)}/menu-items/${numericId}/availability`, { available: next })
              .pipe(catchError(() => of(null)))
              .subscribe();
          }
          return { ...item, isAvailable: next };
        }
        return item;
      })
    );
  }
}
