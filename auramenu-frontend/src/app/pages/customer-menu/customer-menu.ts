import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { catchError, of } from 'rxjs';
import { RestaurantService } from '../../services/restaurant.service';
import { CategoryService } from '../../services/category.service';
import { MenuService } from '../../services/menu.service';
import { PublicMenuService } from '../../services/public-menu.service';
import { Restaurant } from '../../models/restaurant.model';
import { Category } from '../../models/category.model';
import { MenuItem } from '../../models/menu-item.model';
import { Offer } from '../../models/offer.model';
import { environment } from '../../environments/environment';

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
}

export interface OrderRecord {
  id:          string | number;
  tableNumber: string;
  guestPhone:  string;
  status:      string;
  totalAmount: number;
  placedAt:    string;
  items:       { name: string; qty: number; price: number }[];
  notes?:      string;
}

@Component({
  selector: 'app-customer-menu',
  imports: [CommonModule, FormsModule],
  templateUrl: './customer-menu.html',
  styleUrls: ['./customer-menu.css']
})
export class CustomerMenu implements OnInit {
  route              = inject(ActivatedRoute);
  restaurantService  = inject(RestaurantService);
  categoryService    = inject(CategoryService);
  menuService        = inject(MenuService);
  publicMenuService  = inject(PublicMenuService);
  http               = inject(HttpClient);

  // ── Restaurant data ───────────────────────────────────────────────────────
  restaurant   = signal<Restaurant | undefined>(undefined);
  categories   = signal<Category[]>([]);
  menuItems    = signal<MenuItem[]>([]);
  activeOffers = signal<Offer[]>([]);
  isPageLoading = signal<boolean>(true);

  restaurantSlug = '';

  restaurantSuspended = signal<boolean>(false);

  // ── UI state ──────────────────────────────────────────────────────────────
  searchQuery         = signal<string>('');
  activeCategoryTagId = signal<string>('all');
  showMobileCart      = signal<boolean>(false);
  showMobileSidebar   = signal<boolean>(false);

  // ── Table number ──────────────────────────────────────────────────────────
  tableNumber     = signal<number>(0);
  isEditingTable  = signal<boolean>(false);
  tableInputValue = signal<string>('');

  // ── Cart ──────────────────────────────────────────────────────────────────
  cartItems = signal<CartItem[]>([]);

  // ── Guest phone identity ──────────────────────────────────────────────────
  guestPhone        = signal<string>('');
  showPhoneModal    = signal<boolean>(false);
  phoneInput        = signal<string>('');
  phoneError        = signal<string>('');

  // ── Order history ─────────────────────────────────────────────────────────
  orderHistory      = signal<OrderRecord[]>([]);
  showHistoryModal  = signal<boolean>(false);
  isLoadingHistory  = signal<boolean>(false);

  // ── Order placement ───────────────────────────────────────────────────────
  orderPlaced    = signal<boolean>(false);
  orderId        = signal<string>('');
  isPlacingOrder = signal<boolean>(false);

  // ── Computed ──────────────────────────────────────────────────────────────
  filteredDishes = computed(() => {
    let list  = this.menuItems();
    const tag = this.activeCategoryTagId();
    const q   = this.searchQuery().trim().toLowerCase();
    if (tag !== 'all') list = list.filter(i => i.categoryId === tag);
    if (q)             list = list.filter(i =>
      i.name.toLowerCase().includes(q) ||
      (i.description || '').toLowerCase().includes(q)
    );
    return list;
  });

  categoryItemCount = computed((): Record<string, number | undefined> => {
    const map: Record<string, number | undefined> = {};
    for (const item of this.menuItems()) {
      map[item.categoryId] = (map[item.categoryId] ?? 0) + 1;
    }
    return map;
  });

  cartCount    = computed(() => this.cartItems().reduce((s, i) => s + i.quantity, 0));
  cartSubtotal = computed(() => this.cartItems().reduce((s, i) => s + i.menuItem.price * i.quantity, 0));
  cartTax      = computed(() => this.cartSubtotal() * 0.05);
  cartTotal    = computed(() => this.cartSubtotal() + this.cartTax());
  cartIsEmpty  = computed(() => this.cartItems().length === 0);

  estimatedMinutes = computed(() => {
    const count = this.cartCount();
    if (count <= 2) return 15;
    if (count <= 5) return 25;
    return 35;
  });

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const slug = params.get('slug') || params.get('restaurantId') || '';
      this.restaurantSlug = slug;
      this.loadPublicMenu(slug);
    });

    this.route.queryParamMap.subscribe(params => {
      const t = params.get('table');
      if (t && !isNaN(Number(t))) this.tableNumber.set(Number(t));
    });
  }

  // ── Load full public menu from backend ────────────────────────────────────
  loadPublicMenu(slug: string) {
    this.isPageLoading.set(true);
    this.publicMenuService.fetchPublicMenu(slug).subscribe({
      next: (payload) => {
        this.isPageLoading.set(false);
        if (payload) {
          this.restaurant.set(payload.restaurant);
          this.categories.set(payload.categories);
          this.menuItems.set(payload.menuItems);
          this.activeOffers.set(payload.activeOffers);
        }
      },
      error: (err) => {
        this.isPageLoading.set(false);
        if (err.status === 403) {
          this.restaurantSuspended.set(true); // ← add this signal
        }
      }
    });
  }

  // ── Category filter ───────────────────────────────────────────────────────
  selectCategory(tagId: string) {
    this.activeCategoryTagId.set(tagId);
    this.showMobileSidebar.set(false);
  }

  // ── Table editing ─────────────────────────────────────────────────────────
  startEditTable() {
    this.tableInputValue.set(this.tableNumber() > 0 ? String(this.tableNumber()) : '');
    this.isEditingTable.set(true);
  }

  confirmTableEdit() {
    const val = Number(this.tableInputValue());
    if (!isNaN(val) && val > 0) this.tableNumber.set(val);
    this.isEditingTable.set(false);
  }

  cancelTableEdit() { this.isEditingTable.set(false); }

  // ── Cart ──────────────────────────────────────────────────────────────────
  getItemQty(itemId: string): number {
    return this.cartItems().find(c => c.menuItem.id === itemId)?.quantity ?? 0;
  }

  addToCart(item: MenuItem) {
    this.cartItems.update(cart => {
      const existing = cart.find(c => c.menuItem.id === item.id);
      if (existing) return cart.map(c => c.menuItem.id === item.id ? { ...c, quantity: c.quantity + 1 } : c);
      return [...cart, { menuItem: item, quantity: 1 }];
    });
  }

  decrementQty(itemId: string) {
    this.cartItems.update(cart => {
      const existing = cart.find(c => c.menuItem.id === itemId);
      if (!existing) return cart;
      if (existing.quantity === 1) return cart.filter(c => c.menuItem.id !== itemId);
      return cart.map(c => c.menuItem.id === itemId ? { ...c, quantity: c.quantity - 1 } : c);
    });
  }

  clearCart() { this.cartItems.set([]); }

  // ── Phone capture ─────────────────────────────────────────────────────────
  placeOrder() {
    if (this.cartIsEmpty() || this.isPlacingOrder()) return;
    if (!this.guestPhone()) {
      this.phoneInput.set('');
      this.phoneError.set('');
      this.showPhoneModal.set(true);
      return;
    }
    this.submitOrder();
  }

  confirmPhone() {
    const phone = this.phoneInput().trim().replace(/\s/g, '');
    if (!phone) { this.phoneError.set('Please enter your mobile number.'); return; }
    if (!/^[+]?[6-9]\d{9}$/.test(phone) && !/^[+]?\d{7,15}$/.test(phone)) {
      this.phoneError.set('Enter a valid phone number.');
      return;
    }
    this.guestPhone.set(phone);
    this.showPhoneModal.set(false);
    this.loadOrderHistory(phone);
    this.submitOrder();
  }

  // ── Order history ─────────────────────────────────────────────────────────
  loadOrderHistory(phone: string) {
    const slug = this.restaurant()?.slug || this.restaurantSlug;
    if (!slug || !phone) return;

    this.isLoadingHistory.set(true);
    this.http.get<any>(`${environment.apiUrl}/public/orders`, {
      params: { phone, restaurantSlug: slug }
    }).pipe(catchError(() => of(null)))
      .subscribe(res => {
        this.isLoadingHistory.set(false);
        if (res?.success && Array.isArray(res.data)) {
          this.orderHistory.set(res.data.map((o: any) => this.mapOrderRecord(o)));
        } else {
          // localStorage fallback
          try {
            const stored = localStorage.getItem('orders_' + phone + '_' + slug);
            if (stored) this.orderHistory.set(JSON.parse(stored));
          } catch {}
        }
      });
  }

  private mapOrderRecord(o: any): OrderRecord {
    let items = o.items;
    if (typeof items === 'string') { try { items = JSON.parse(items); } catch { items = []; } }
    return {
      id:          o.id,
      tableNumber: o.tableNumber || o.table_number || '',
      guestPhone:  o.guestPhone  || o.guest_phone  || '',
      status:      (o.status || 'PENDING').toUpperCase(),
      totalAmount: parseFloat(o.totalAmount || o.total_amount || 0),
      placedAt:    o.placedAt || o.placed_at || new Date().toISOString(),
      items:       Array.isArray(items) ? items : [],
      notes:       o.notes || ''
    };
  }

  private saveOrderLocally(orderId: string) {
    const phone = this.guestPhone();
    const slug  = this.restaurant()?.slug || this.restaurantSlug;
    if (!phone || !slug) return;
    const order: OrderRecord = {
      id:          orderId,
      tableNumber: `Table ${this.tableNumber() || '01'}`,
      guestPhone:  phone,
      status:      'PENDING',
      totalAmount: this.cartTotal(),
      placedAt:    new Date().toISOString(),
      items:       this.cartItems().map(c => ({ name: c.menuItem.name, qty: c.quantity, price: c.menuItem.price }))
    };
    const updated = [order, ...this.orderHistory()];
    this.orderHistory.set(updated);
    try { localStorage.setItem('orders_' + phone + '_' + slug, JSON.stringify(updated)); } catch {}
  }

  // ── Place order ───────────────────────────────────────────────────────────
  private submitOrder() {
    if (this.cartIsEmpty() || this.isPlacingOrder()) return;
    this.isPlacingOrder.set(true);

    const tableNum = this.tableNumber() > 0
      ? `Table ${this.tableNumber() < 10 ? '0' + this.tableNumber() : this.tableNumber()}`
      : 'Table 01';

    const slug = this.restaurant()?.slug || this.restaurantSlug;

    const payload = {
      guestPhone:     this.guestPhone(),
      restaurantSlug: slug,
      tableNumber:    tableNum,
      totalAmount:    Math.round(this.cartTotal() * 100) / 100,
      notes:          '',
      items:          this.cartItems().map(i => ({
        name:  i.menuItem.name,
        qty:   i.quantity,
        price: i.menuItem.price,
        note:  i.menuItem.isVeg ? 'Vegetarian' : ''
      }))
    };

    this.http.post<any>(`${environment.apiUrl}/public/orders`, payload)
      .pipe(catchError(() => of(null)))
      .subscribe(res => {
        const id = res?.data?.id
          ? String(res.data.id)
          : 'ORD-' + Math.random().toString(36).substring(2, 8).toUpperCase();

        this.orderId.set(id);
        this.saveOrderLocally(id);
        this.loadOrderHistory(this.guestPhone());
        this.orderPlaced.set(true);
        this.isPlacingOrder.set(false);
        this.showMobileCart.set(false);
      });
  }

  closeOrderSuccess() {
    this.orderPlaced.set(false);
    this.clearCart();
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  formatPrice(price: number): string { return '₹' + price.toFixed(2); }

  getCategoryName(categoryId: string): string {
    return this.categories().find(c => c.id === categoryId)?.name ?? '';
  }

  formatOrderDate(dateStr: string): string {
    try {
      return new Date(dateStr).toLocaleString('en-IN', {
        day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
      });
    } catch { return dateStr; }
  }

  parseOrderItems(items: any): any[] {
    if (Array.isArray(items)) return items;
    try { return JSON.parse(items); } catch { return []; }
  }

  orderStatusColor(status: string): string {
    const s = (status || '').toUpperCase();
    if (s === 'PENDING')   return 'text-amber-400';
    if (s === 'PREPARING') return 'text-blue-400';
    if (s === 'DONE')      return 'text-green-400';
    return 'text-gray-400';
  }

  trackById(_: number, item: any) { return item.id; }
}
