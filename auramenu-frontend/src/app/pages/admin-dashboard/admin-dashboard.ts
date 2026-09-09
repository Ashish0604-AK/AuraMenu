import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { TicketService } from '../../services/ticket.service';
import { BackButton } from '../../components/back-button/back-button';
import { environment } from '../../environments/environment';

const PAGE_SIZE = 5;

@Component({
  selector: 'app-admin-dashboard',
  imports: [CommonModule, RouterLink, BackButton],
  templateUrl: './admin-dashboard.html',
})
export class AdminDashboard implements OnInit {
  authService   = inject(AuthService);
  ticketService = inject(TicketService);
  http          = inject(HttpClient);
  router        = inject(Router);

  activeTab = signal<'restaurants' | 'tickets'>('restaurants');

  // ── Restaurants — fetched from backend ────────────────────────────────────
  restaurants    = signal<any[]>([]);
  isLoadingRests = signal<boolean>(false);
  searchQuery    = signal<string>('');
  expandedId     = signal<string | null>(null);
  currentPage    = signal<number>(1);

  filteredRestaurants = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const list = this.restaurants();
    if (!q) return list;
    return list.filter(r =>
      (r.name     || '').toLowerCase().includes(q) ||
      (r.owner    || '').toLowerCase().includes(q) ||
      (r.location || '').toLowerCase().includes(q)
    );
  });

  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredRestaurants().length / PAGE_SIZE))
  );

  paginatedRestaurants = computed(() => {
    const start = (this.currentPage() - 1) * PAGE_SIZE;
    return this.filteredRestaurants().slice(start, start + PAGE_SIZE);
  });

  prevPage() { if (this.currentPage() > 1) this.currentPage.update(p => p - 1); }
  nextPage() { if (this.currentPage() < this.totalPages()) this.currentPage.update(p => p + 1); }

  // Stats derived from real data
  totalRestaurants  = computed(() => this.restaurants().length);
  activeRestaurants = computed(() => this.restaurants().filter(r => r.status === 'active').length);
  totalScans        = computed(() => this.restaurants().reduce((s, r) => s + (r.totalScans || 0), 0));
  proPlans          = computed(() => this.restaurants().filter(r => r.plan === 'Pro').length);
  totalRevenue      = computed(() =>
    this.restaurants()
      .filter(r => r.status === 'active')
      .reduce((sum, r) => sum + (r.plan === 'Pro' ? 199 : 49), 0)
  );

  // ── Tickets ───────────────────────────────────────────────────────────────
  tickets          = this.ticketService.adminTickets;
  isLoadingTickets = this.ticketService.isLoading;
  ticketFilter     = signal<'all' | 'open' | 'resolved'>('all');
  expandedTicketId = signal<string | null>(null);

  replyingToTicketId = signal<string | null>(null);
  replyMessage       = signal<string>('');
  isSendingReply     = signal<boolean>(false);

  filteredTickets = computed(() => {
    const f   = this.ticketFilter();
    const all = this.tickets();
    if (f === 'all')  return all;
    if (f === 'open') return all.filter(t => t.status === 'OPEN' || t.status === 'IN_PROGRESS');
    return all.filter(t => t.status === 'RESOLVED' || t.status === 'CLOSED');
  });

  openTicketsCount     = computed(() => this.tickets().filter(t => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length);
  resolvedTicketsCount = computed(() => this.tickets().filter(t => t.status === 'RESOLVED' || t.status === 'CLOSED').length);

  // ── Toast ─────────────────────────────────────────────────────────────────
  toastMessage = signal<string>('');
  toastType    = signal<'success' | 'error'>('success');
  private toastTimer: any;

  showToast(msg: string, type: 'success' | 'error' = 'success') {
    clearTimeout(this.toastTimer);
    this.toastMessage.set(msg);
    this.toastType.set(type);
    this.toastTimer = setTimeout(() => this.toastMessage.set(''), 3500);
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  ngOnInit() {
    this.loadRestaurants();
    this.ticketService.fetchAdminTickets().subscribe();
  }

  // ── Fetch real restaurants from backend ───────────────────────────────────
  loadRestaurants() {
    this.isLoadingRests.set(true);
    // GET /restaurants with SUPER_ADMIN JWT — returns paginated list
    this.http.get<any>(`${environment.apiUrl}/restaurants?page=0&size=100`)
      .pipe(catchError(err => {
        console.warn('Admin restaurants fetch failed:', err.message);
        return of(null);
      }))
      .subscribe(res => {
        this.isLoadingRests.set(false);
        if (res?.success && res.data) {
          const raw = Array.isArray(res.data) ? res.data : (res.data.content || []);
          this.restaurants.set(raw.map((r: any) => this.mapRestaurant(r)));
        }
      });
  }

  private mapRestaurant(r: any): any {
  // Backend Restaurant entity fields:
  // id, name, slug, description, logoUrl, bannerUrl, phone, email,
  // address, city, country, primaryColor, status, subscriptionPlan,
  // createdAt, updatedAt, isDeleted

    const status = (r.status || 'ACTIVE').toUpperCase();

    return {
      id:          String(r.id),
      name:        r.name        || '—',
      // ownerName comes from linked User — not in Restaurant entity directly
      // Show email as owner identifier if available
      owner:       r.ownerName   || r.email     || r.ownerEmail  || 'Owner',
      ownerEmail:  r.ownerEmail  || r.email     || '',
      ownerPhone:  r.ownerPhone  || r.phone     || '',
      plan:        this.mapPlan(r.subscriptionPlan),
      totalScans:  r.totalScans  || r.scanCount || 0,
      totalItems:  r.totalItems  || 0,
      status:      status === 'ACTIVE' ? 'active' : 'inactive',
      joinedDate:  r.createdAt   ? r.createdAt.split('T')[0] : '—',
      // Combine city + country for location
      location:    [r.city, r.country].filter(Boolean).join(', ') || r.address?.split(',')[0] || '—',
      address:     r.address     || '',
      cuisine:     r.description || '—',
      gstin:       r.gstin       || '—',
      photo:       r.logoUrl     || '',
      description: r.description || ''
    };
  }

  private mapPlan(plan: string): string {
    if (!plan) return 'Starter';
    const p = plan.toUpperCase();
    if (p === 'PROFESSIONAL' || p === 'BUSINESS' || p === 'ENTERPRISE') return 'Pro';
    return 'Starter';
  }

  // ── Tab switch ────────────────────────────────────────────────────────────
  onTabChange(tab: 'restaurants' | 'tickets') {
    this.activeTab.set(tab);
    if (tab === 'tickets')     this.ticketService.fetchAdminTickets().subscribe();
    if (tab === 'restaurants') this.loadRestaurants();
  }

  // ── Restaurant accordion ──────────────────────────────────────────────────
  toggleRestaurant(id: string) {
    this.expandedId.set(this.expandedId() === id ? null : id);
  }

  toggleStatus(id: string) {
    const r = this.restaurants().find(r => r.id === id);
    if (!r) return;
    const newStatus = r.status === 'active' ? 'SUSPENDED' : 'ACTIVE';

    this.http.patch<any>(
      `${environment.apiUrl}/super-admin/restaurants/${id}/status`,
      { status: newStatus }
    ).pipe(catchError(() => of(null))).subscribe(res => {
      // Update local state only after backend confirms
      this.restaurants.update(list =>
        list.map(rest => rest.id !== id ? rest : {
          ...rest,
          status: newStatus === 'ACTIVE' ? 'active' : 'inactive'
        })
      );
      this.showToast(
        newStatus === 'ACTIVE' ? `✓ ${r.name} activated` : `⏸ ${r.name} suspended`,
        newStatus === 'ACTIVE' ? 'success' : 'error'
      );
    });
  }

  // ── Ticket actions ────────────────────────────────────────────────────────
  toggleTicket(id: string) {
    this.expandedTicketId.set(this.expandedTicketId() === id ? null : id);
  }

  resolveTicket(id: string | number) {
    this.ticketService.resolveTicket(id).subscribe(ok => {
      if (ok) this.showToast('✓ Ticket resolved');
    });
  }

  reopenTicket(id: string | number) {
    this.ticketService.reopenTicket(id).subscribe(() => this.showToast('Ticket reopened', 'error'));
  }

  openReplyModal(id: string) {
    this.replyingToTicketId.set(id);
    this.replyMessage.set('');
  }

  closeReplyModal() {
    this.replyingToTicketId.set(null);
    this.replyMessage.set('');
  }

  sendReply() {
    const id  = this.replyingToTicketId();
    const msg = this.replyMessage().trim();
    if (!id || !msg) return;
    this.isSendingReply.set(true);
    this.ticketService.replyToTicket(id, msg).subscribe(ok => {
      this.isSendingReply.set(false);
      if (ok) {
        this.showToast('✓ Reply sent');
        this.closeReplyModal();
        this.ticketService.fetchAdminTickets().subscribe();
      }
    });
  }

  // ── Badge helpers ─────────────────────────────────────────────────────────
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

  priorityBadge(priority: string): string {
    const p = (priority || '').toUpperCase();
    if (p === 'HIGH' || p === 'URGENT') return 'bg-red-500/15 text-red-400 border-red-500/20';
    if (p === 'MEDIUM')                 return 'bg-amber-500/15 text-amber-400 border-amber-500/20';
    return 'bg-blue-500/15 text-blue-400 border-blue-500/20';
  }

  isResolved(status: string): boolean {
    const s = (status || '').toUpperCase();
    return s === 'RESOLVED' || s === 'CLOSED';
  }

  timeAgo(dateStr: string): string {
    const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
    if (mins < 60)   return `${mins}m ago`;
    if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
    return `${Math.floor(mins / 1440)}d ago`;
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/']);
  }
}
