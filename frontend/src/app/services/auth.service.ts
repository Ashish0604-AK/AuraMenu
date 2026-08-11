import { Injectable, signal } from '@angular/core';

export interface UserSession {
  id: string;
  email: string;
  role: 'owner' | 'chef' | 'super-admin';
  name: string;
  restaurantId?: string;
  restaurantPhoto?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  // Use Angular signals for highly reactive auth state
  currentUser = signal<UserSession | null>(null);

  isLoggedIn = signal<boolean>(false);

  login(email: string, role: 'owner' | 'chef' | 'super-admin'): boolean {
    const defaultRestaurantId = role === 'owner' ? 'r1' : undefined;
    this.currentUser.set({
      id: role === 'owner' ? 'u1' : role === 'chef' ? 'u2' : 'u3',
      email: email,
      role: role,
      name: role === 'owner' ? 'Owner Name' : role === 'chef' ? 'Chef Name '   : 'Super Administrator',
      restaurantId: defaultRestaurantId
    });
    this.isLoggedIn.set(true);
    return true;
  }

  logout() {
    this.currentUser.set(null);
    this.isLoggedIn.set(false);
  }

  signupOwner(info: { name: string; email: string; restaurantName: string; planId: string ; photo?: string }) {
    // Mock successful signup, register session
    this.currentUser.set({
      id: 'unew',
      email: info.email,
      role: 'owner',
      name: info.name,
      restaurantId: 'r1', // mock binder
      restaurantPhoto: info.photo ?? '' // default empty, can be updated later
    });
    this.isLoggedIn.set(true);
  }
  signupChef(info: { name: string; email: string; restaurantName: string; planId: string }) {
    // Mock successful signup, register session
    this.currentUser.set({
      id: 'unew',
      email: info.email,
      role: 'chef',
      name: info.name,
      restaurantId: 'r1', // mock binder
    });
    this.isLoggedIn.set(true);
  }

  signupSuperAdmin(info: { name: string; email: string }) {
    this.currentUser.set({
      id: 'uadmin',
      email: info.email,
      role: 'super-admin',
      name: info.name
    });
    this.isLoggedIn.set(true);
  }


}
