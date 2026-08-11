import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { MOCK_RESTAURANTS_ADMIN } from '../../mock-data/orders.data';

@Component({
  selector: 'app-admin-dashboard',
  imports: [CommonModule , RouterLink],
  templateUrl: './admin-dashboard.html',
})
export class AdminDashboard {
  authService = inject(AuthService);
  router = inject(Router);

  restaurants = signal(MOCK_RESTAURANTS_ADMIN);

  // Search filter
  searchQuery = signal<string>('');

  filteredRestaurants = computed(() => {
    const q = this.searchQuery().toLowerCase();
    if (!q) return this.restaurants();
    return this.restaurants().filter(r =>
      r.name.toLowerCase().includes(q) ||
      r.owner.toLowerCase().includes(q) ||
      r.location.toLowerCase().includes(q)
    );
  });

  // Summary stats
  totalRestaurants = computed(() => this.restaurants().length);
  activeRestaurants = computed(() => this.restaurants().filter(r => r.status === 'active').length);
  totalScans = computed(() => this.restaurants().reduce((sum, r) => sum + r.totalScans, 0));
  proPlans = computed(() => this.restaurants().filter(r => r.plan === 'Pro').length);

  planBadge(plan: string): string {
    return plan === 'Pro'
      ? 'bg-orange-500/15 text-orange-400 border-orange-500/20'
      : 'bg-white/5 text-gray-400 border-white/10';
  }

  statusBadge(status: string): string {
    return status === 'active'
      ? 'bg-green-500/15 text-green-400 border-green-500/20'
      : 'bg-red-500/15 text-red-400 border-red-500/20';
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/']);
  }
}
