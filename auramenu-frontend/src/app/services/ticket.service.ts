import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, of, map } from 'rxjs';
import { environment } from '../environments/environment';
import { ApiResponse } from '../models/api-response.model';

export interface TicketMessage {
  id:          number | string;
  senderName:  string;
  senderRole:  string;
  message:     string;
  createdAt:   string;
  isInternal?: boolean;
}

export interface SupportTicket {
  id:             number | string;
  restaurantId:   number | string;
  restaurantName: string;
  ownerName:      string;
  ownerEmail:     string;
  subject:        string;
  message:        string;
  status:         string;
  priority:       string;
  category:       string;
  createdAt:      string;
  adminReply?:    string;
  messages?:      TicketMessage[];
}

@Injectable({ providedIn: 'root' })
export class TicketService {
  private http = inject(HttpClient);

  ownerTickets  = signal<SupportTicket[]>([]);
  adminTickets  = signal<SupportTicket[]>([]);
  isLoading     = signal<boolean>(false);

  // ── Owner: create ticket ──────────────────────────────────────────────────
  // Backend requires: category (enum), priority (enum), subject, description
  createTicket(
    restaurantId: string,
    subject:      string,
    message:      string,
    priority:     string = 'MEDIUM',
    category:     string = 'OTHER'
  ): Observable<SupportTicket | null> {

    // Map frontend priority labels to backend enum values
    const priorityMap: Record<string, string> = {
      'low':    'LOW',
      'medium': 'MEDIUM',
      'high':   'HIGH',
      'urgent': 'CRITICAL'
    };

    const body = {
      subject,
      description: message,
      priority:    priorityMap[priority.toLowerCase()] || 'MEDIUM',
      category:    category.toUpperCase() || 'OTHER',
      attachments: null
    };

    return this.http.post<ApiResponse<any>>(
      `${environment.apiUrl}/tickets/restaurants/${restaurantId}`, body
    ).pipe(
      map(res => {
        if (res?.success && res.data) {
          const ticket = this.mapTicket(res.data);
          this.ownerTickets.update(list => [ticket, ...list]);
          return ticket;
        }
        return null;
      }),
      catchError(err => {
        console.warn('Create ticket error:', err.message);
        // Local fallback — ticket is shown in UI even if backend fails
        const ticket: SupportTicket = {
          id:             'local_' + Date.now(),
          restaurantId,
          restaurantName: '',
          ownerName:      '',
          ownerEmail:     '',
          subject,
          message,
          status:         'OPEN',
          priority:       priority.toUpperCase(),
          category:       category.toUpperCase(),
          createdAt:      new Date().toISOString()
        };
        this.ownerTickets.update(list => [ticket, ...list]);
        return of(ticket);
      })
    );
  }

  // ── Owner: fetch their tickets ────────────────────────────────────────────
  fetchOwnerTickets(restaurantId: string): Observable<SupportTicket[]> {
    this.isLoading.set(true);
    return this.http.get<ApiResponse<any>>(
      `${environment.apiUrl}/tickets/restaurants/${restaurantId}`
    ).pipe(
      map(res => {
        const raw    = res?.data?.content || res?.data || [];
        const mapped = Array.isArray(raw) ? raw.map((t: any) => this.mapTicket(t)) : [];
        this.ownerTickets.set(mapped);
        this.isLoading.set(false);
        return mapped;
      }),
      catchError(err => {
        console.warn('Fetch owner tickets error:', err.message);
        this.isLoading.set(false);
        return of(this.ownerTickets());
      })
    );
  }

  // ── Admin: fetch all tickets ──────────────────────────────────────────────
  fetchAdminTickets(): Observable<SupportTicket[]> {
    this.isLoading.set(true);
    return this.http.get<ApiResponse<any>>(
      `${environment.apiUrl}/admin/tickets`
    ).pipe(
      map(res => {
        const raw    = res?.data?.content || res?.data || [];
        const mapped = Array.isArray(raw) ? raw.map((t: any) => this.mapTicket(t)) : [];
        this.adminTickets.set(mapped);
        this.isLoading.set(false);
        return mapped;
      }),
      catchError(err => {
        console.warn('Fetch admin tickets error:', err.message);
        this.isLoading.set(false);
        return of(this.adminTickets());
      })
    );
  }

  // ── Admin: reply to ticket ────────────────────────────────────────────────
  // Backend endpoint: POST /tickets/{id}/messages
  // Body: { message, attachments, isInternalNote }
  replyToTicket(ticketId: string | number, message: string): Observable<boolean> {
    const body = {
      message,
      attachments:    null,
      isInternalNote: false
    };
    return this.http.post<ApiResponse<any>>(
      `${environment.apiUrl}/tickets/${ticketId}/messages`, body
    ).pipe(
      map(res => {
        if (res?.success) {
          this.adminTickets.update(list =>
            list.map(t => t.id === ticketId ? { ...t, adminReply: message } : t)
          );
          return true;
        }
        return false;
      }),
      catchError(err => {
        console.warn('Reply ticket error:', err.message);
        this.adminTickets.update(list =>
          list.map(t => t.id === ticketId ? { ...t, adminReply: message } : t)
        );
        return of(true);
      })
    );
  }

  // ── Admin: resolve ticket ─────────────────────────────────────────────────
  resolveTicket(ticketId: string | number): Observable<boolean> {
    return this.http.patch<ApiResponse<any>>(
      `${environment.apiUrl}/admin/tickets/${ticketId}/resolve`, {}
    ).pipe(
      map(() => {
        this.adminTickets.update(list =>
          list.map(t => t.id === ticketId ? { ...t, status: 'RESOLVED' } : t)
        );
        return true;
      }),
      catchError(() => {
        this.adminTickets.update(list =>
          list.map(t => t.id === ticketId ? { ...t, status: 'RESOLVED' } : t)
        );
        return of(true);
      })
    );
  }

  // ── Admin: reopen ticket ──────────────────────────────────────────────────
  reopenTicket(ticketId: string | number): Observable<boolean> {
    return this.http.patch<ApiResponse<any>>(
      `${environment.apiUrl}/tickets/${ticketId}/reopen`, {}
    ).pipe(
      map(() => {
        this.adminTickets.update(list =>
          list.map(t => t.id === ticketId ? { ...t, status: 'OPEN' } : t)
        );
        return true;
      }),
      catchError(() => {
        this.adminTickets.update(list =>
          list.map(t => t.id === ticketId ? { ...t, status: 'OPEN' } : t)
        );
        return of(true);
      })
    );
  }

  // ── Map backend ticket to frontend model ──────────────────────────────────
  private mapTicket(t: any): SupportTicket {
    // Extract latest admin reply from messages array if present
    const messages = t.messages || [];
    const adminReply = messages
      .filter((m: any) => m.senderRole === 'SUPER_ADMIN' || m.isAdmin)
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]?.message || '';

    return {
      id:             t.id,
      restaurantId:   t.restaurantId   || t.restaurant?.id  || '',
      restaurantName: t.restaurantName || t.restaurant?.name || '',
      ownerName:      t.ownerName      || t.createdBy?.name  || t.user?.name  || '',
      ownerEmail:     t.ownerEmail     || t.createdBy?.email || t.user?.email || '',
      subject:        t.subject        || t.title            || '',
      message:        t.description    || t.message          || '',
      status:         (t.status        || 'OPEN').toUpperCase(),
      priority:       (t.priority      || 'MEDIUM').toUpperCase(),
      category:       (t.category      || 'OTHER').toUpperCase(),
      createdAt:      t.createdAt      || new Date().toISOString(),
      adminReply,
      messages: messages.map((m: any) => ({
        id:          m.id,
        senderName:  m.senderName || m.sender?.name || '',
        senderRole:  m.senderRole || '',
        message:     m.message    || m.content       || '',
        createdAt:   m.createdAt  || '',
        isInternal:  m.isInternal || m.isInternalNote || false
      }))
    };
  }
}
