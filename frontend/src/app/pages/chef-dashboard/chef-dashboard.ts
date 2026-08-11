import { Component, inject, signal, computed , OnInit, OnDestroy} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { MOCK_ORDERS, Order } from '../../mock-data/orders.data';


@Component({
  selector: 'app-chef-dashboard',
  imports: [CommonModule,RouterLink],
  templateUrl: './chef-dashboard.html',
})
export class ChefDashboard implements OnInit, OnDestroy {
  authService = inject(AuthService);
  router = inject(Router);

  // All orders as a signal so updates re-render reactively
  orders = signal<Order[]>(MOCK_ORDERS);

  // Active filter tab: 'all' | 'pending' | 'preparing' | 'done'
  activeFilter = signal<'all' | 'pending' | 'preparing' | 'done'>('all');

  filterTabs: Array<'all' | 'pending' | 'preparing' | 'done'> = ['all', 'pending', 'preparing', 'done'];

  // Computed filtered list
  filteredOrders = computed(() => {
    const f = this.activeFilter();
    if (f === 'all') return this.orders();
    return this.orders().filter(o => o.status === f);
  });

  // Computed counts for header badges
  pendingCount  = computed(() => this.orders().filter(o => o.status === 'pending').length);
  preparingCount = computed(() => this.orders().filter(o => o.status === 'preparing').length);
  doneCount     = computed(() => this.orders().filter(o => o.status === 'done').length);

  // Move order to next status
  advanceOrder(orderId: string) {
    this.orders.update(list =>
      list.map(o => {
        if (o.id !== orderId) return o;
        const next = o.status === 'pending' ? 'preparing' : 'done';
        return { ...o, status: next };
      })
    );
  }

  // How long ago was the order placed
  // timeAgo(date: Date): string {
  //   const mins = Math.floor((Date.now() - date.getTime()) / 60000);
  //   if (mins < 1) return 'just now';
  //   if (mins < 60) return `${mins}m ago`;
  //   return `${Math.floor(mins / 60)}h ${mins % 60}m ago`;
  // }

  
  // Call this in constructor or ngOnInit
  private timerInterval: any;
   Math = Math; 

  ngOnInit() {
    // this.loadOrders(); // existing or future method
    // Tick every second so timeAgo() re-renders live
    this.timerInterval = setInterval(() => {
      this.orders.update(o => [...o]); // force signal refresh
    }, 1000);
  }

  ngOnDestroy() {
    clearInterval(this.timerInterval);
  }

  // Replace existing timeAgo with this fuller version
  timeAgo(date: Date): string {
   
    const mins = Math.floor((Date.now() - date.getTime()) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m ago`;
  }

  // New: estimated prep time per order based on item count
  estimatedMins(order: Order): number {
    const count = order.items.reduce((s, i) => s + i.qty, 0);
    if (count <= 2) return 15;
    if (count <= 5) return 25;
    return 35;
  }

  // New: minutes elapsed since order placed
  elapsedMins(date: Date): number {
    return Math.floor((Date.now() - date.getTime()) / 60000);
  }

  // New: remaining time (can go negative = overdue)
  remainingMins(order: Order): number {
    return this.estimatedMins(order) - this.elapsedMins(order.placedAt);
  }



  // Badge color per status
  statusColor(status: Order['status']): string {
    return {
      pending:   'bg-amber-500/15 text-amber-400 border-amber-500/20',
      preparing: 'bg-blue-500/15  text-blue-400  border-blue-500/20',
      done:      'bg-green-500/15 text-green-400 border-green-500/20',
    }[status];
  }

  // CTA label for the advance button
  advanceLabel(status: Order['status']): string {
    return status === 'pending' ? 'Start Preparing' : 'Mark as Done';
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/']);
  }
}
