import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { ModalService } from '../../services/modal.service';
import { BackButton } from '../../components/back-button/back-button';
import { environment } from '../../environments/environment';

// Local Order type matching backend response
export interface ChefOrder {
  id:          string | number;
  tableNumber: string;
  guestPhone:  string;
  status:      'pending' | 'preparing' | 'done' | 'cancelled';
  totalAmount: number;
  placedAt:    string | Date;
  specialRequest?: string;
  notes?:      string;
  items:       { name: string; qty: number; price: number; note?: string }[];
}

@Component({
  selector: 'app-chef-dashboard',
  imports: [CommonModule, RouterLink, BackButton],
  templateUrl: './chef-dashboard.html',
})
export class ChefDashboard implements OnInit, OnDestroy {
  authService  = inject(AuthService);
  toastService = inject(ToastService);
  modalService = inject(ModalService);
  http         = inject(HttpClient);
  router       = inject(Router);

  Math = Math;

  // ── State ─────────────────────────────────────────────────────────────────
  localOrders   = signal<ChefOrder[]>([]);
  activeFilter  = signal<'all' | 'pending' | 'preparing' | 'done'>('all');
  isLoading     = signal<boolean>(false);
  currentTime   = signal<number>(Date.now());
  filterTabs: Array<'all' | 'pending' | 'preparing' | 'done'> = ['all', 'pending', 'preparing', 'done'];

  private clockTicker:  any;
  private pollInterval: any;
  private timerInterval: any;

  // ── Computed ──────────────────────────────────────────────────────────────
  filteredOrders = computed(() => {
    const f = this.activeFilter();
    const all = this.localOrders();
    if (f === 'all') return all;
    return all.filter((o: ChefOrder) => o.status.toLowerCase() === f);
  });

  pendingCount   = computed(() => this.localOrders().filter(o => o.status.toLowerCase() === 'pending').length);
  preparingCount = computed(() => this.localOrders().filter(o => o.status.toLowerCase() === 'preparing').length);
  doneCount      = computed(() => this.localOrders().filter(o => o.status.toLowerCase() === 'done').length);

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  ngOnInit() {
    // Clock tick for countdown timers
    this.clockTicker = setInterval(() => this.currentTime.set(Date.now()), 1000);

    // Timer tick to force re-render of computed timers
    this.timerInterval = setInterval(() => {
      this.localOrders.update(o => [...o]);
    }, 1000);

    // Load orders immediately then poll every 15s
    this.fetchOrders();
    this.pollInterval = setInterval(() => this.fetchOrders(), 15000);
  }

  ngOnDestroy() {
    clearInterval(this.clockTicker);
    clearInterval(this.timerInterval);
    clearInterval(this.pollInterval);
  }

  // ── Fetch orders from backend ─────────────────────────────────────────────
  fetchOrders() {
    this.isLoading.set(true);
    this.http.get<any>(`${environment.apiUrl}/orders`)
      .pipe(catchError(err => {
        console.warn('Chef orders fetch failed:', err.message);
        return of(null);
      }))
      .subscribe(res => {
        this.isLoading.set(false);
        if (res?.success && Array.isArray(res.data)) {
          const mapped: ChefOrder[] = res.data.map((o: any) => this.mapOrder(o));
          this.localOrders.set(mapped);
        }
      });
  }

  private mapOrder(o: any): ChefOrder {
    let items = o.items;
    if (typeof items === 'string') {
      try { items = JSON.parse(items); } catch { items = []; }
    }
    return {
      id:          o.id,
      tableNumber: o.tableNumber || o.table_number || 'N/A',
      guestPhone:  o.guestPhone  || o.guest_phone  || '',
      status:      (o.status || 'pending').toLowerCase() as ChefOrder['status'],
      totalAmount: parseFloat(o.totalAmount || o.total_amount || 0),
      placedAt:    o.placedAt   || o.placed_at   || new Date().toISOString(),
      specialRequest:  o.specialRequest || o.notes       || '', 
      notes:       o.notes || '',
      items:       Array.isArray(items) ? items : []
    };
  }

  // ── Advance order status ──────────────────────────────────────────────────
  advanceOrder(orderId: string | number) {
    const order = this.localOrders().find(o => String(o.id) === String(orderId));
    if (!order) return;

    const nextStatus = order.status === 'pending' ? 'PREPARING' : 'DONE';

    // Optimistic update locally first
    this.localOrders.update(list =>
      list.map(o => String(o.id) === String(orderId)
        ? { ...o, status: nextStatus.toLowerCase() as ChefOrder['status'] }
        : o
      )
    );

    // Sync to backend
    this.http.patch<any>(
      `${environment.apiUrl}/orders/${orderId}/status`,
      { status: nextStatus }
    ).pipe(catchError(() => of(null))).subscribe(res => {
      if (!res?.success) {
        // Rollback if backend failed
        this.localOrders.update(list =>
          list.map(o => String(o.id) === String(orderId)
            ? { ...o, status: order.status }
            : o
          )
        );
        this.toastService.error?.('Update Failed', 'Could not update order status.');
      }
    });
  }

  clearDoneOrders() {
    this.localOrders.update(list =>
      list.filter(o => o.status.toLowerCase() !== 'done')
    );
  }

  // ── Timer helpers ─────────────────────────────────────────────────────────
  parseDate(date: string | Date): Date {
    return typeof date === 'string' ? new Date(date) : date;
  }

  timeAgo(date: string | Date): string {
    const d       = this.parseDate(date);
    const diffSec = Math.floor((this.currentTime() - d.getTime()) / 1000);
    if (diffSec < 10) return 'just now';
    if (diffSec < 60) return `${diffSec}s ago`;
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `${mins}m ago`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m ago`;
  }

  estimatedMins(order: ChefOrder): number {
    const count = order.items.reduce((s, i) => s + i.qty, 0);
    if (count <= 2) return 15;
    if (count <= 5) return 25;
    return 35;
  }

  elapsedSeconds(date: string | Date): number {
    return Math.max(0, Math.floor((this.currentTime() - this.parseDate(date).getTime()) / 1000));
  }

  remainingSeconds(order: ChefOrder): number {
    return (this.estimatedMins(order) * 60) - this.elapsedSeconds(order.placedAt);
  }

  formatCountdown(order: ChefOrder): { text: string; isOverdue: boolean } {
    const rem = this.remainingSeconds(order);
    if (rem >= 0) {
      const m = Math.floor(rem / 60);
      const s = rem % 60;
      return { text: `${m}m ${s < 10 ? '0' : ''}${s}s left`, isOverdue: false };
    } else {
      const over = Math.abs(rem);
      const m = Math.floor(over / 60);
      const s = over % 60;
      return { text: `${m}m ${s < 10 ? '0' : ''}${s}s overdue`, isOverdue: true };
    }
  }

  progressPercent(order: ChefOrder): number {
    const totalSec   = this.estimatedMins(order) * 60;
    const elapsedSec = this.elapsedSeconds(order.placedAt);
    return Math.min(100, Math.max(0, Math.floor((elapsedSec / totalSec) * 100)));
  }

  statusColor(status: string): string {
    const s = status.toLowerCase();
    return s === 'pending'   ? 'bg-amber-500/15 text-amber-400 border-amber-500/20'
         : s === 'preparing' ? 'bg-blue-500/15 text-blue-400 border-blue-500/20'
         :                     'bg-green-500/15 text-green-400 border-green-500/20';
  }

  advanceLabel(status: string): string {
    return status.toLowerCase() === 'pending' ? 'Start Preparing' : 'Mark as Done';
  }

  logout() {
    this.modalService.confirm({
      title: 'Sign Out Kitchen Session',
      message: 'Are you sure you want to log out of the Chef Kitchen panel?',
      type: 'warning',
      confirmText: 'Sign Out',
      onConfirm: () => {
        this.authService.logout();
        this.router.navigate(['/login']);
      }
    });
  }
}
