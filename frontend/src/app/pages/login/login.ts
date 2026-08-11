import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class Login {
  authService = inject(AuthService);
  router = inject(Router);

  // Switcher role tab
  activeTab = signal<'owner' | 'chef' | 'super-admin'>('owner');

  // Input states
  email    = signal<string>('chef.laurent@jardinprovence.fr');
  password = signal<string>('**********');
  rememberMe = signal<boolean>(true);

  isLoading    = signal<boolean>(false);
  errorMessage = signal<string>('');

  setRoleTab(role: 'owner' | 'chef' | 'super-admin') {
    this.activeTab.set(role);
    if (role === 'owner') {
      this.email.set('chef.laurent@jardinprovence.fr');
    } else if (role === 'chef') {
      this.email.set('chef@jardinprovence.fr');
    } else {
      this.email.set('ops@spicyqr.io');
    }
  }

  // Role → route map
  private readonly roleRoutes: Record<string, string> = {
    'owner':       '/dashboard/owner',
    'chef':        '/dashboard/chef',
    'super-admin': '/dashboard/admin',
  };

  onSubmit() {
    this.isLoading.set(true);
    this.errorMessage.set('');

    setTimeout(() => {
      try {
        const success = this.authService.login(this.email(), this.activeTab());
        if (success) {
          const role = this.authService.currentUser()?.role ?? 'owner';
          this.router.navigate([this.roleRoutes[role]]);
        } else {
          this.errorMessage.set('Invalid credentials. Please retry.');
        }
      } catch (err: any) {
        this.errorMessage.set(err.message || 'Verification error.');
      } finally {
        this.isLoading.set(false);
      }
    }, 1000);
  }
}
