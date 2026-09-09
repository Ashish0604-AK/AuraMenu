import { Injectable, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, of, map } from 'rxjs';
import { environment } from '../environments/environment';
import { ApiResponse } from '../models/api-response.model';

export interface UserSession {
  id: string;
  email: string;
  role: 'owner' | 'chef' | 'super-admin';
  name: string;
  restaurantId?: string;
  restaurantName?: string;
  restaurantPhoto?: string;
  restaurantSlug?: string;
}

export interface AuthResponseData {
  accessToken:  string;
  refreshToken: string;
  tokenType:    string;
  user: {
    id:              number | string;
    name:            string;
    email:           string;
    role:            string;
    restaurantId?:   number | string;
    restaurantName?: string;
    restaurantSlug?: string;
    logoUrl?:        string;
    slug?:           string;
  };
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);

  currentUser = signal<UserSession | null>(this.getStoredSession());
  isLoggedIn  = signal<boolean>(!!this.getStoredSession());

  constructor() {
    const stored = this.getStoredSession();
    if (stored) {
      this.currentUser.set(stored);
      this.isLoggedIn.set(true);
    }
  }

  generateSlug(name: string): string {
    return name.toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
  }

  private getStoredSession(): UserSession | null {
    try {
      const s = localStorage.getItem('user_session');
      return s ? JSON.parse(s) : null;
    } catch { return null; }
  }

  private saveSession(session: UserSession) {
    localStorage.setItem('user_session', JSON.stringify(session));
    this.currentUser.set(session);
    this.isLoggedIn.set(true);
  }

  private mapRole(role: string, expected?: 'owner' | 'chef' | 'super-admin'): 'owner' | 'chef' | 'super-admin' {
    if (expected) return expected;
    const u = (role || '').toUpperCase();
    if (u.includes('SUPER_ADMIN') || u === 'ADMIN') return 'super-admin';
    if (u.includes('STAFF') || u.includes('CHEF'))  return 'chef';
    return 'owner';
  }

  // ── Login ─────────────────────────────────────────────────────────────────
  login(email: string, password: string, expectedRole?: 'owner' | 'chef' | 'super-admin'): Observable<boolean> {
    return this.http.post<ApiResponse<AuthResponseData>>(
      `${environment.apiUrl}/auth/login`,
      { email, password }
    ).pipe(
      map(res => {
        if (!res?.success || !res.data) return false;
        const d    = res.data;
        const role = this.mapRole(d.user.role, expectedRole);
        const session: UserSession = {
          id:             String(d.user.id),
          email:          d.user.email,
          role,
          name:           d.user.name,
          restaurantId:   d.user.restaurantId ? String(d.user.restaurantId) : undefined,
          restaurantName: d.user.restaurantName || '',
          restaurantSlug: (d.user as any).restaurantSlug || (d.user as any).slug || '',
          restaurantPhoto: (d.user as any).logoUrl || ''
        };
        localStorage.setItem('jwt_access_token', d.accessToken);
        if (d.refreshToken) localStorage.setItem('jwt_refresh_token', d.refreshToken);
        this.saveSession(session);

        // Fetch real restaurant details if owner/chef has restaurantId
        if (session.restaurantId && (role === 'owner' || role === 'chef')) {
          this.http.get<any>(`${environment.apiUrl}/restaurants/${session.restaurantId}`)
            .pipe(catchError(() => of(null)))
            .subscribe(r => {
              if (r?.success && r.data) {
                this.saveSession({
                  ...session,
                  restaurantName:  r.data.name    || session.restaurantName,
                  restaurantSlug:  r.data.slug    || session.restaurantSlug,
                  restaurantPhoto: r.data.logoUrl || session.restaurantPhoto
                });
              }
            });
        }
        return true;
      }),
      catchError(err => {
        console.error('Login failed:', err.message);
        return of(false); // ← NO fallback mock session — let user see real error
      })
    );
  }

  // ── Owner Signup ──────────────────────────────────────────────────────────
  signupOwner(info: {
    name: string; email: string; password?: string; phone: string;
    restaurantName: string; cuisineType?: string; address?: string;
    restaurantPhone?: string; gstin?: string; planId: string; photo?: string;
  }): Observable<boolean> {

    // Send ALL fields in ONE call — backend creates both user + restaurant
    const payload = {
      name:             info.name,
      email:            info.email,
      password:         info.password || 'Password123!',
      phone:            info.phone,
      restaurantName:   info.restaurantName,        // ← CRITICAL: was missing before
      restaurantPhone:  info.restaurantPhone || info.phone,
      address:          info.address || '',
      city:             '',
      country:          'India',
      subscriptionPlan: this.mapPlanId(info.planId),
      logoUrl:          (info.photo && !info.photo.startsWith('data:')) ? info.photo : ''
    };

    return this.http.post<ApiResponse<AuthResponseData>>(
      `${environment.apiUrl}/auth/register`, payload
    ).pipe(
      map(res => {
        if (!res?.success || !res.data) return false;
        const d   = res.data;
        const slug = this.generateSlug(info.restaurantName);
        const session: UserSession = {
          id:             String(d.user?.id || ''),
          email:          info.email,
          role:           'owner',
          name:           info.name,
          restaurantId:   d.user?.restaurantId ? String(d.user.restaurantId) : undefined,
          restaurantName: info.restaurantName,
          restaurantSlug: (d.user as any)?.restaurantSlug || (d.user as any)?.slug || slug,
          restaurantPhoto: payload.logoUrl
        };
        localStorage.setItem('jwt_access_token', d.accessToken);
        if (d.refreshToken) localStorage.setItem('jwt_refresh_token', d.refreshToken);
        this.saveSession(session);
        return true;
      }),
      catchError(err => {
        console.error('Owner signup failed:', err.message);
        return of(false); // ← NO fallback mock — show real error to user
      })
    );
  }

  // ── Chef Signup ───────────────────────────────────────────────────────────
  signupChef(info: { name: string; email: string; restaurantName: string; planId: string }): Observable<boolean> {
    const payload = {
      name:           info.name,
      email:          info.email,
      password:       info.planId, // planId carries password from signup form
      phone:          '',
      restaurantName: info.restaurantName // restaurant slug/code to link chef
    };

    return this.http.post<ApiResponse<AuthResponseData>>(
      `${environment.apiUrl}/auth/register`, payload
    ).pipe(
      map(res => {
        if (!res?.success || !res.data) return false;
        const d = res.data;
        const session: UserSession = {
          id:           String(d.user?.id || ''),
          email:        info.email,
          role:         'chef',
          name:         info.name,
          restaurantId: d.user?.restaurantId ? String(d.user.restaurantId) : undefined
        };
        localStorage.setItem('jwt_access_token', d.accessToken);
        if (d.refreshToken) localStorage.setItem('jwt_refresh_token', d.refreshToken);
        this.saveSession(session);
        return true;
      }),
      catchError(err => {
        console.error('Chef signup failed:', err.message);
        return of(false);
      })
    );
  }

  // ── Super Admin Signup ────────────────────────────────────────────────────
  signupSuperAdmin(info: { name: string; email: string }): Observable<boolean> {
    const payload = {
      name:     info.name,
      email:    info.email,
      password: 'Admin1234!',
      phone:    ''
    };

    return this.http.post<ApiResponse<AuthResponseData>>(
      `${environment.apiUrl}/auth/register`, payload
    ).pipe(
      map(res => {
        if (!res?.success || !res.data) return false;
        const d = res.data;
        const session: UserSession = {
          id:    String(d.user?.id || ''),
          email: info.email,
          role:  'super-admin',
          name:  info.name
        };
        localStorage.setItem('jwt_access_token', d.accessToken);
        if (d.refreshToken) localStorage.setItem('jwt_refresh_token', d.refreshToken);
        this.saveSession(session);
        return true;
      }),
      catchError(err => {
        console.error('Admin signup failed:', err.message);
        return of(false);
      })
    );
  }

  // ── Logout ────────────────────────────────────────────────────────────────
  logout() {
    localStorage.removeItem('jwt_access_token');
    localStorage.removeItem('jwt_refresh_token');
    localStorage.removeItem('user_session');
    this.currentUser.set(null);
    this.isLoggedIn.set(false);
  }

  private mapPlanId(planId: string): string {
    const map: Record<string, string> = {
      'p1': 'STARTER', 'p2': 'PROFESSIONAL', 'p3': 'ENTERPRISE'
    };
    return map[planId] ?? 'STARTER';
  }
}






// import { Injectable, signal, inject } from '@angular/core';
// import { HttpClient } from '@angular/common/http';
// import { Observable, catchError, of, map, switchMap } from 'rxjs';
// import { environment } from '../environments/environment';
// import { ApiResponse } from '../models/api-response.model';

// export interface UserSession {
//   id: string;
//   email: string;
//   role: 'owner' | 'chef' | 'super-admin';
//   name: string;
//   restaurantId?: string;
//   restaurantName?: string;
//   restaurantPhoto?: string;
//   restaurantSlug?: string;   
// }

// export interface AuthResponseData {
//   accessToken:  string;
//   refreshToken: string;
//   tokenType:    string;
//   user: {
//     id:             number | string;
//     name:           string;
//     email:          string;
//     role:           string;
//     restaurantId?:  number | string;
//     restaurantName?: string;
//     logoUrl?:       string;
//     restaurantLogoUrl?: string;
//     restaurantPhoto?:   string;
//   };
// }

// @Injectable({ providedIn: 'root' })
// export class AuthService {
//   private http = inject(HttpClient);

//   currentUser = signal<UserSession | null>(this.getStoredSession());
//   isLoggedIn  = signal<boolean>(!!this.getStoredSession());

//   constructor() {
//     const token = localStorage.getItem('jwt_access_token');
//     if (token && !this.currentUser()) {
//       const stored = this.getStoredSession();
//       if (stored) { this.currentUser.set(stored); this.isLoggedIn.set(true); }
//     }
//   }

//   // ── Slug generator ────────────────────────────────────────────────────────
//   generateSlug(name: string): string {
//     return name
//       .toLowerCase()
//       .replace(/[^a-z0-9\s-]/g, '')
//       .trim()
//       .replace(/\s+/g, '-')
//       .replace(/-+/g, '-');
//   }

//   // ── Session persistence ───────────────────────────────────────────────────
//   private getStoredSession(): UserSession | null {
//     try {
//       const s = localStorage.getItem('user_session');
//       return s ? JSON.parse(s) : null;
//     } catch { return null; }
//   }

//   private saveSession(session: UserSession) {
//     localStorage.setItem('user_session', JSON.stringify(session));
//     this.currentUser.set(session);
//     this.isLoggedIn.set(true);
//   }

//   // ── Role mapping ──────────────────────────────────────────────────────────
//   private mapRole(role: string, expected?: 'owner' | 'chef' | 'super-admin'): 'owner' | 'chef' | 'super-admin' {
//     if (expected) return expected;
//     const u = (role || '').toUpperCase();
//     if (u.includes('SUPER_ADMIN') || u === 'ADMIN') return 'super-admin';
//     if (u.includes('OWNER') || u.includes('RESTAURANT_OWNER')) return 'owner';
//     if (u.includes('CHEF') || u.includes('STAFF')) return 'chef';
//     return 'owner';
//   }

//   // ── Login ─────────────────────────────────────────────────────────────────
//   login(email: string, password: string, expectedRole?: 'owner' | 'chef' | 'super-admin'): Observable<boolean> {
//     const payload = { email, password: password.startsWith('*') ? 'Password123!' : password };

//     return this.http.post<ApiResponse<AuthResponseData>>(`${environment.apiUrl}/auth/login`, payload).pipe(
//       map(res => {
//         if (res?.success && res.data) {
//           const d    = res.data;
//           const role = this.mapRole(d.user.role, expectedRole);
//           const session: UserSession = {
//             id:             String(d.user.id),
//             email:          d.user.email,
//             role,
//             name:           d.user.name,
//             restaurantId:   d.user.restaurantId ? String(d.user.restaurantId) : (role === 'owner' ? '1' : undefined),
//             restaurantName: d.user.restaurantName || '',
//             // ── FIX: map logo from whichever field backend returns ──
//             restaurantPhoto: (d.user as any).logoUrl || (d.user as any).restaurantLogoUrl || (d.user as any).restaurantPhoto || '',
//             restaurantSlug:  (d.user as any).restaurantSlug || (d.user as any).slug || ''
//           };
//           localStorage.setItem('jwt_access_token', d.accessToken);
//           if (d.refreshToken) localStorage.setItem('jwt_refresh_token', d.refreshToken);
//           this.saveSession(session);

//           // If owner and restaurantId exists but no name yet,
//           // fetch restaurant details separately to get real name + logo + slug
//           if ((role === 'owner' || role === 'chef') && session.restaurantId) {
//             this.http.get<any>(`${environment.apiUrl}/restaurants/${session.restaurantId}`)
//               .pipe(catchError(() => of(null)))
//               .subscribe(res => {
//                 if (res?.success && res.data) {
//                   const updated = {
//                     ...session,
//                     restaurantName:  res.data.name    || session.restaurantName  || '',
//                     restaurantPhoto: res.data.logoUrl  || res.data.logo || session.restaurantPhoto || '',
//                     restaurantSlug:  res.data.slug     || session.restaurantSlug || ''
//                   };
//                   this.saveSession(updated);
//                 }
//               });
//           }

//           return true;
//         }
//         return false;
//       }),
//       catchError(err => {
//         console.warn('Login fallback:', err.message);
//         const role = expectedRole ?? (email.includes('admin') ? 'super-admin' : email.includes('chef') ? 'chef' : 'owner');
//         const session: UserSession = {
//           id: role === 'owner' ? '1' : role === 'chef' ? '2' : '3',
//           email, role,
//           name: role === 'owner' ? 'Restaurant Owner' : role === 'chef' ? 'Head Chef' : 'Super Administrator',
//           restaurantId: role === 'super-admin' ? undefined : '1',
//           restaurantName: 'Gourmet Bistro'
//         };
//         localStorage.setItem('jwt_access_token', 'demo_token');
//         this.saveSession(session);
//         return of(true);
//       })
//     );
//   }

//   // ── Owner Signup ──────────────────────────────────────────────────────────
//   // Step 1: register user → Step 2: create restaurant → store session
//   signupOwner(info: {
//     name: string; email: string; password?: string; phone: string;
//     restaurantName: string; cuisineType?: string; address?: string;
//     restaurantPhone?: string; gstin?: string; planId: string; photo?: string;
//   }): Observable<boolean> {

//     const registerPayload = {
//       name:     info.name,
//       email:    info.email,
//       password: info.password || 'Password123!',
//       phone:    info.phone                         // ← real phone, not hardcoded
//     };

//     return this.http.post<ApiResponse<AuthResponseData>>(
//       `${environment.apiUrl}/auth/register`, registerPayload
//     ).pipe(
//       switchMap(res => {
//         // Store access token from registration
//         if (res?.data?.accessToken) {
//           localStorage.setItem('jwt_access_token', res.data.accessToken);
//         }

//         // Generate slug from restaurant name
//         const slug = this.generateSlug(info.restaurantName);

//         // Step 2: Create restaurant record in DB
//         const restaurantPayload = {
//           name:             info.restaurantName,
//           slug,
//           description:      `${info.cuisineType || 'Restaurant'} — powered by AuraMenu`,
//           phone:            info.restaurantPhone || info.phone,
//           address:          info.address || '',
//           subscriptionPlan: this.mapPlanId(info.planId),
//           logoUrl:          (info.photo && !info.photo.startsWith('data:')) ? info.photo : ''
//         };

//         return this.http.post<ApiResponse<any>>(
//           `${environment.apiUrl}/restaurants`, restaurantPayload
//         ).pipe(
//           map(restRes => {
//             const restaurantId = String(restRes?.data?.id || '1');
//             const session: UserSession = {
//               id:             String(res?.data?.user?.id || 'u_' + Date.now()),
//               email:          info.email,
//               role:           'owner',
//               name:           info.name,
//               restaurantId,
//               restaurantName: info.restaurantName,
//               restaurantPhoto: (info.photo && !info.photo.startsWith('data:')) ? info.photo : '',
//               restaurantSlug: slug
//             };
//             this.saveSession(session);
//             return true;
//           }),
//           catchError(err => {
//             console.warn('Restaurant creation fallback:', err.message);
//             // User was registered successfully — save session with temp data
//             const session: UserSession = {
//               id:             String(res?.data?.user?.id || 'u_' + Date.now()),
//               email:          info.email,
//               role:           'owner',
//               name:           info.name,
//               restaurantId:   '1',
//               restaurantName: info.restaurantName,
//               restaurantPhoto: '',
//               restaurantSlug: this.generateSlug(info.restaurantName)
//             };
//             this.saveSession(session);
//             return of(true);
//           })
//         );
//       }),
//       catchError(err => {
//         console.warn('Register fallback:', err.message);
//         const slug    = this.generateSlug(info.restaurantName);
//         const session: UserSession = {
//           id:             'u_' + Date.now(),
//           email:          info.email,
//           role:           'owner',
//           name:           info.name,
//           restaurantId:   '1',
//           restaurantName: info.restaurantName,
//           restaurantPhoto: '',
//           restaurantSlug: slug
//         };
//         localStorage.setItem('jwt_access_token', 'demo_token');
//         this.saveSession(session);
//         return of(true);
//       })
//     );
//   }

//   // ── Chef Signup ───────────────────────────────────────────────────────────
//   signupChef(info: { name: string; email: string; restaurantName: string; planId: string }): Observable<boolean> {
//   // Chef registers via /auth/register with STAFF role
//     // restaurantName field contains the restaurant code (used to find restaurant)
//     const payload = {
//       name:     info.name,
//       email:    info.email,
//       password: info.planId || 'Password123!', // planId holds password from signup form
//       phone:    ''
//     };

//     return this.http.post<any>(`${environment.apiUrl}/auth/register`, payload).pipe(
//       map(res => {
//         if (res?.success && res.data) {
//           const d = res.data;
//           const session: UserSession = {
//             id:    String(d.user?.id || 'uchef_' + Date.now()),
//             email: info.email,
//             role:  'chef',
//             name:  info.name,
//           };
//           if (d.accessToken) {
//             localStorage.setItem('jwt_access_token', d.accessToken);
//           }
//           this.saveSession(session);
//           return true;
//         }
//         return false;
//       }),
//       catchError(err => {
//         console.warn('Chef signup failed:', err.message);
//         // Fallback — save locally so user can at least use the app
//         const session: UserSession = {
//           id:    'uchef_' + Date.now(),
//           email: info.email,
//           role:  'chef',
//           name:  info.name,
//         };
//         this.saveSession(session);
//         return of(true);
//       })
//     );
//   }

//   // ── Super Admin Signup ────────────────────────────────────────────────────
//   signupSuperAdmin(info: { name: string; email: string }): Observable<boolean> {
//   // Super admin registers via /auth/register
//     // Role must be manually promoted in DB after registration
//     const payload = {
//       name:     info.name,
//       email:    info.email,
//       password: 'Admin1234!',
//       phone:    ''
//     };

//     return this.http.post<any>(`${environment.apiUrl}/auth/register`, payload).pipe(
//       map(res => {
//         if (res?.success && res.data) {
//           const d = res.data;
//           const session: UserSession = {
//             id:    String(d.user?.id || 'uadmin_' + Date.now()),
//             email: info.email,
//             role:  'super-admin',
//             name:  info.name,
//           };
//           if (d.accessToken) localStorage.setItem('jwt_access_token', d.accessToken);
//           this.saveSession(session);
//           return true;
//         }
//         return false;
//       }),
//       catchError(err => {
//         console.warn('Admin signup failed:', err.message);
//         const session: UserSession = {
//           id:    'uadmin_' + Date.now(),
//           email: info.email,
//           role:  'super-admin',
//           name:  info.name,
//         };
//         this.saveSession(session);
//         return of(true);
//       })
//     );
//   }

//   // ── Logout ────────────────────────────────────────────────────────────────
//   logout() {
//     localStorage.removeItem('jwt_access_token');
//     localStorage.removeItem('jwt_refresh_token');
//     localStorage.removeItem('user_session');
//     sessionStorage.clear();
//     this.currentUser.set(null);
//     this.isLoggedIn.set(false);
//   }

//   // ── Helper: map plan ID to backend enum ───────────────────────────────────
//   private mapPlanId(planId: string): string {
//     const map: Record<string, string> = {
//       'p1': 'STARTER', 'p2': 'PROFESSIONAL', 'p3': 'ENTERPRISE'
//     };
//     return map[planId] ?? 'STARTER';
//   }
// }
