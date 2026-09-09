import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, of, forkJoin, map, switchMap } from 'rxjs';
import { environment } from '../environments/environment';
import { Restaurant } from '../models/restaurant.model';
import { Category } from '../models/category.model';
import { MenuItem } from '../models/menu-item.model';
import { Offer } from '../models/offer.model';
import { RestaurantService } from './restaurant.service';
import { CategoryService } from './category.service';
import { MenuService } from './menu.service';
import { OfferService } from './offer.service';

export interface PublicMenuPayload {
  restaurant:   Restaurant;
  categories:   Category[];
  menuItems:    MenuItem[];
  activeOffers: Offer[];
}

@Injectable({ providedIn: 'root' })
export class PublicMenuService {
  private http              = inject(HttpClient);
  private restaurantService = inject(RestaurantService);
  private categoryService   = inject(CategoryService);
  private menuService       = inject(MenuService);
  private offerService      = inject(OfferService);

  fetchPublicMenu(slug: string): Observable<PublicMenuPayload | null> {
    // Try slug-based endpoint first, fall back to token-based
    const slugUrl  = `${environment.apiUrl}/public/menu/restaurant/${encodeURIComponent(slug)}`;
    const tokenUrl = `${environment.apiUrl}/public/menu/${encodeURIComponent(slug)}`;

    return this.http.get<any>(slugUrl).pipe(
      catchError(() => this.http.get<any>(tokenUrl)),
      map(res => {
        if (!res?.success || !res.data) return null;
        return this.mapPayload(res.data, slug);
      }),
      catchError(() => {
        // Final fallback: fetch restaurant then items separately
        return this.fetchByParts(slug);
      })
    );
  }

  private fetchByParts(slug: string): Observable<PublicMenuPayload | null> {
    // GET restaurant by slug
    return this.http.get<any>(`${environment.apiUrl}/restaurants/slug/${slug}`).pipe(
      switchMap(res => {
        if (!res?.success || !res.data) return of(null);
        const rd = res.data;
        const restaurantId = rd.id;

        // Fetch items and categories in parallel
        return forkJoin({
          items: this.http.get<any>(`${environment.apiUrl}/public/restaurants/${restaurantId}/menu`)
            .pipe(catchError(() => of({ data: [] }))),
          offers: this.http.get<any>(`${environment.apiUrl}/public/restaurants/${restaurantId}/offers`)
            .pipe(catchError(() => of({ data: [] })))
        }).pipe(
          map(({ items, offers }) => {
            const allItems: any[] = items?.data || [];

            // Build categories from items
            const catMap = new Map<string, any>();
            allItems.forEach((item: any) => {
              const cat = item.category;
              if (cat && !catMap.has(String(cat.id))) {
                catMap.set(String(cat.id), cat);
              }
            });

            const categories: Category[] = Array.from(catMap.values()).map(c => ({
              id:           String(c.id),
              restaurantId: String(restaurantId),
              name:         c.name,
              icon:         c.icon || 'Utensils',
              sortOrder:    c.displayOrder || 1
            }));

            const menuItems: MenuItem[] = allItems.map((item: any) => ({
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

            const restaurant: Restaurant = {
              id:          String(rd.id),
              name:        rd.name || '',
              slug:        rd.slug || slug,
              tagline:     rd.description || '',
              logo:        rd.logoUrl || '',
              banner:      rd.bannerUrl || '',
              address:     rd.address || '',
              phone:       rd.phone || '',
              rating:      4.8,
              reviewCount: 0,
              currency:    '₹',
              tableCount:  20,
              isPublished: rd.status === 'ACTIVE'
            };

            const activeOffers: Offer[] = (offers?.data || []).map((o: any) => ({
              id:                 String(o.id),
              restaurantId:       String(restaurantId),
              title:              o.title,
              discountPercentage: o.discountPercentage || 10,
              description:        o.description || '',
              code:               o.code || '',
              isActive:           true
            }));

            const payload: PublicMenuPayload = { restaurant, categories, menuItems, activeOffers };
            this.restaurantService.setRestaurant(restaurant);
            this.categoryService.setCategories(categories);
            this.menuService.setMenuItems(menuItems);
            this.offerService.setOffers(activeOffers);
            return payload;
          })
        );
      }),
      catchError(err => {
        console.error('fetchByParts failed:', err.message);
        return of(null);
      })
    );
  }

  private mapPayload(d: any, fallbackSlug: string): PublicMenuPayload {
    const rd = d.restaurant || d || {};

    const restaurant: Restaurant = {
      id:          String(rd.id || ''),
      name:        rd.name || '',
      slug:        rd.slug || fallbackSlug,
      tagline:     rd.description || '',
      logo:        rd.logoUrl || rd.logo || '',
      banner:      rd.bannerUrl || '',
      address:     rd.address || '',
      phone:       rd.phone || '',
      rating:      4.8,
      reviewCount: 0,
      currency:    '₹',
      tableCount:  20,
      isPublished: rd.status === 'ACTIVE' || rd.isPublished === true
    };

    const categories: Category[] = (d.categories || []).map((c: any) => ({
      id:           String(c.id),
      restaurantId: String(rd.id),
      name:         c.name,
      icon:         c.icon || 'Utensils',
      sortOrder:    c.displayOrder || 1
    }));

    const menuItems: MenuItem[] = (d.menuItems || []).map((item: any) => ({
      id:          String(item.id),
      categoryId:  String(item.categoryId || item.category?.id || ''),
      name:        item.name,
      price:       Number(item.price),
      description: item.description || '',
      image:       item.imageUrl || item.image || '',
      isAvailable: item.isAvailable ?? true,
      isVeg:       item.vegNonveg === 'VEG' || item.vegNonveg === 'VEGAN',
      isPopular:   item.isPopular || false,
      spicyLevel:  item.spiceLevel || 0
    }));

    const activeOffers: Offer[] = (d.activeOffers || d.offers || []).map((o: any) => ({
      id:                 String(o.id),
      restaurantId:       String(rd.id),
      title:              o.title,
      discountPercentage: o.discountPercentage || 10,
      description:        o.description || '',
      code:               o.code || '',
      isActive:           true
    }));

    const payload = { restaurant, categories, menuItems, activeOffers };
    this.restaurantService.setRestaurant(restaurant);
    this.categoryService.setCategories(categories);
    this.menuService.setMenuItems(menuItems);
    this.offerService.setOffers(activeOffers);
    return payload;
  }
}
