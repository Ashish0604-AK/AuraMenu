import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { PRICING_PLANS } from '../../mock-data/landing.data';
import { PricingPlan } from '../../models/pricing-plan.model';
import { BackButton } from '../../components/back-button/back-button';

@Component({
  selector: 'app-signup',
  imports: [CommonModule, RouterLink, FormsModule, BackButton],
  templateUrl: './signup.html',
  styleUrls: ['./signup.css']
})
export class Signup {
  authService = inject(AuthService);
  router      = inject(Router);

  activePortal = signal<'owner' | 'chef' | 'super-admin'>('owner');
  currentStep  = signal<number>(1);

  // ── Step 1: Owner Info ────────────────────────────────────────────────────
  ownerName     = signal<string>('');
  ownerEmail    = signal<string>('');
  ownerPassword = signal<string>('');
  ownerPhone    = signal<string>('');   // ← NEW: real phone

  // ── Step 1: Chef Info ─────────────────────────────────────────────────────
  chefName       = signal<string>('');
  chefEmail      = signal<string>('');
  chefPassword   = signal<string>('');
  restaurantCode = signal<string>('');

  // ── Step 2: Restaurant Info ───────────────────────────────────────────────
  restaurantName  = signal<string>('');
  cuisineType     = signal<string>('Modern French Fine Dining');
  venueAddress    = signal<string>('');
  venuePhone      = signal<string>('');
  gstin           = signal<string>('');
  restaurantPhoto = signal<string>('');

  // ── Step 3: Plan ──────────────────────────────────────────────────────────
  plans          : PricingPlan[] = PRICING_PLANS;
  selectedPlanId = signal<string>('p2');

  // ── Form state ────────────────────────────────────────────────────────────
  isLoading    = signal<boolean>(false);
  errorMessage = signal<string>('');

  // ── Portal switch ─────────────────────────────────────────────────────────
  setPortal(portal: 'owner' | 'chef' | 'super-admin') {
    this.activePortal.set(portal);
    this.currentStep.set(1);
    this.errorMessage.set('');
  }

  // ── Step navigation ───────────────────────────────────────────────────────
  nextStep() {
    this.errorMessage.set('');

    if (this.currentStep() === 1) {
      if (this.activePortal() === 'chef') {
        if (!this.chefName() || !this.chefEmail() || !this.chefPassword()) {
          this.errorMessage.set('Please fill out all your details.');
          return;
        }
      } else {
        // Owner step 1 validation
        if (!this.ownerName() || !this.ownerEmail() || !this.ownerPassword()) {
          this.errorMessage.set('Please fill out all owner details before proceeding.');
          return;
        }

        // ── Phone validation: exactly 10 digits, Indian mobile ──────────────
        const phone = this.ownerPhone().replace(/\s/g, '');
        if (!phone) {
          this.errorMessage.set('Mobile number is required.');
          return;
        }
        if (!/^[6-9]\d{9}$/.test(phone)) {
          this.errorMessage.set('Enter a valid 10-digit Indian mobile number (starts with 6-9).');
          return;
        }
      }
    } else if (this.currentStep() === 2) {
      if (!this.restaurantName() || !this.venueAddress()) {
        this.errorMessage.set('Please input restaurant name and operational address.');
        return;
      }
      if (!this.gstin()) {
        this.errorMessage.set('GSTIN is required for tax & verification purposes.');
        return;
      }
      const gstinPattern = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
      if (!gstinPattern.test(this.gstin().toUpperCase())) {
        this.errorMessage.set('Invalid GSTIN format. Example: 27AAPFU0939F1ZV');
        return;
      }
    }

    this.currentStep.update(n => n + 1);
  }

  prevStep() {
    this.currentStep.update(n => n - 1);
    this.errorMessage.set('');
  }

  selectPlan(planId: string) {
    this.selectedPlanId.set(planId);
  }

  // ── Final register ────────────────────────────────────────────────────────
  onRegister() {
    this.isLoading.set(true);
    this.errorMessage.set('');

    let action$: any;

    if (this.activePortal() === 'owner') {
      action$ = this.authService.signupOwner({
        name:           this.ownerName(),
        email:          this.ownerEmail(),
        password:       this.ownerPassword(),
        phone:          this.ownerPhone(),           // ← real phone
        restaurantName: this.restaurantName(),
        cuisineType:    this.cuisineType(),
        address:        this.venueAddress(),
        restaurantPhone: this.venuePhone(),
        gstin:          this.gstin(),
        planId:         this.selectedPlanId(),
        photo:          this.restaurantPhoto()
      });
    } else if (this.activePortal() === 'chef') {
      action$ = this.authService.signupChef({
        name:           this.chefName(),
        email:          this.chefEmail(),
        restaurantName: this.restaurantCode(),
        planId:         this.chefPassword()
      });
    } else {
      action$ = this.authService.signupSuperAdmin({
        name:  this.ownerName() || 'Admin Operator',
        email: this.ownerEmail() || 'admin@restaurantqr.com'
      });
    }

    action$.subscribe({
      next: () => {
        this.isLoading.set(false);
        this.currentStep.set(4);
      },
      error: (err: any) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.message || 'Registration failed. Please try again.');
      }
    });
  }

  // ── Dashboard redirect ────────────────────────────────────────────────────
  enterDashboard() {
    const role = this.authService.currentUser()?.role;
    if (role === 'owner')       this.router.navigate(['/dashboard/owner']);
    else if (role === 'chef')   this.router.navigate(['/dashboard/chef']);
    else                        this.router.navigate(['/dashboard/admin']);
  }

  // ── Restaurant photo upload ───────────────────────────────────────────────
  handleRestaurantPhotoSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file  = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.errorMessage.set('Please select a valid image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.errorMessage.set('Image size should not exceed 5MB.');
      return;
    }
    const reader  = new FileReader();
    reader.onload = () => this.restaurantPhoto.set(reader.result as string);
    reader.readAsDataURL(file);
  }

  clearRestaurantPhoto() {
    this.restaurantPhoto.set('');
  }
}
