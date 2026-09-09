import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, of, map } from 'rxjs';
import { environment } from '../environments/environment';

export interface OrderItem {
  name:  string;
  qty:   number;
  price: number;
  note?: string;
}

export interface PlaceOrderPayload {
  guestPhone:     string;
  restaurantSlug: string;
  tableNumber:    string;
  items:          OrderItem[];
  totalAmount:    number;
  notes?:         string;
}

export interface Order{
  id:           number | string;
  guestPhone:   string;
  tableNumber:  string;
  status:       'pending' | 'preparing' | 'done' | 'cancelled';
  totalAmount:  number;
  placedAt:     string;
  items:        OrderItem[] | string;  // may arrive as JSON string
  notes?:       string;
  restaurantId: number;
}

@Injectable({ providedIn: 'root' })
export class OrderService {
  private http = inject(HttpClient);

  // Signals used by chef dashboard
  ordersSignal = signal<Order[]>([]);

  // ── Guest: place order ──────────────────────────────────────────────────
  placeOrder(payload: PlaceOrderPayload): Observable<Order | null> {
    return this.http.post<any>(
      `${environment.apiUrl}/public/orders`, payload
    ).pipe(
      map(res => {
        if (res?.success && res.data) return this.mapOrder(res.data);
        return null;
      }),
      catchError(err => {
        console.error('Place order error:', err);
        return of(null);
      })
    );
  }

  // ── Guest: fetch order history ──────────────────────────────────────────
  getOrderHistory(phone: string, restaurantSlug: string): Observable<Order[]> {
    return this.http.get<any>(
      `${environment.apiUrl}/public/orders`,
      { params: { phone, restaurantSlug } }
    ).pipe(
      map(res => (res?.data || []).map((o: any) => this.mapOrder(o))),
      catchError(() => of([]))
    );
  }

  // ── Chef: fetch all restaurant orders ──────────────────────────────────
  getRestaurantOrders(): Observable<Order[]> {
    return this.http.get<any>(`${environment.apiUrl}/orders`).pipe(
      map(res => {
        const orders = (res?.data || []).map((o: any) => this.mapOrder(o));
        this.ordersSignal.set(orders);
        return orders;
      }),
      catchError(() => of(this.ordersSignal()))
    );
  }

  // ── Chef: update order status ───────────────────────────────────────────
  updateOrderStatus(orderId: string | number, status: string): Observable<Order | null> {
    return this.http.patch<any>(
      `${environment.apiUrl}/orders/${orderId}/status`,
      { status: status.toLowerCase() }
    ).pipe(
      map(res => res?.data ? this.mapOrder(res.data) : null),
      catchError(() => of(null))
    );
  }

  // ── Map backend response to OrderRecord ─────────────────────────────────
  private mapOrder(o: any): Order {
    let items = o.items;
    // Parse JSON string if backend returns it as string
    if (typeof items === 'string') {
      try { items = JSON.parse(items); } catch { items = []; }
    }
    return {
      id:           o.id,
      guestPhone:   o.guestPhone   || o.guest_phone   || '',
      tableNumber:  o.tableNumber  || o.table_number  || '',
      status:       (o.status || 'pending').toLowerCase(),
      totalAmount:  parseFloat(o.totalAmount || o.total_amount || 0),
      placedAt:     o.placedAt     || o.placed_at     || new Date().toISOString(),
      items,
      notes:        o.notes || '',
      restaurantId: o.restaurantId || o.restaurant_id || 0
    };
  }
}
