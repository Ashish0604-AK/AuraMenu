import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { RestaurantService } from '../../services/restaurant.service';
import { CategoryService } from '../../services/category.service';
import { MenuService } from '../../services/menu.service';
import { Restaurant } from '../../models/restaurant.model';
import { Category } from '../../models/category.model';
import { MenuItem } from '../../models/menu-item.model';
import { RECENT_SCAN_ACTIVITIES, MONTHLY_ANALYTICS_CHART } from '../../mock-data/owner_dashboard.data';

@Component({
  selector: 'app-owner-dashboard',
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './owner-dashboard.html',
  styleUrls: ['./owner-dashboard.css']
})
export class OwnerDashboard {
  authService = inject(AuthService);
  restaurantService = inject(RestaurantService);
  categoryService = inject(CategoryService);
  menuService = inject(MenuService);
  router = inject(Router);

  // Active page state: 'overview' | 'categories' | 'items' | 'qr' | 'settings'
  activeTab = signal<string>('overview');

  // Active restaurant selection
  activeRestaurant = computed(() => this.restaurantService.getActiveRestaurant());

  // Scans history log
  scansHistory = signal(RECENT_SCAN_ACTIVITIES);
  chartData = signal(MONTHLY_ANALYTICS_CHART);

  // --- Category Management States ---
  newCategoryName = signal<string>('');
  newCategoryIcon = signal<string>('Utensils');
  editingCategoryId = signal<string | null>(null);
  editingCategoryName = signal<string>('');

  // --- Menu Item Management States ---
  newItemName = signal<string>('');
  newItemPrice = signal<number>(12.00);
  newItemDescription = signal<string>('');
  newItemImage = signal<string>('');
  imageUploadPreview = signal<string>('');   
  imageInputMode = signal<'upload' | 'url'>('upload');
  newItemIsVeg = signal<boolean>(true);
  newItemCategoryId = signal<string>('');
  newItemSpicyLevel = signal<number>(0);

  // Editing menu item
  editingItemId = signal<string | null>(null);

  // --- QR Template Editor States ---
  qrStyle = signal<'square' | 'rounded' | 'dots'>('rounded');
  qrFgColor = signal<string>('#fc6011');
  qrBgColor = signal<string>('#ffffff');
  qrIncludeLogo = signal<boolean>(true);
  qrDownloadSimulated = signal<boolean>(false);

  // Helper selectors
  categories = computed(() => {
    const rId = this.activeRestaurant()?.id || 'r1';
    return this.categoryService.getCategoriesForRestaurant(rId);
  });

  menuItems = computed(() => {
    const catIds = this.categories().map(c => c.id);
    return this.menuService.getMenuItemsForCategories(catIds);
  });

  totalMenuItemsCount = computed(() => this.menuItems().length);
  totalCategoriesCount = computed(() => this.categories().length);

  // Active selection of category tabs inside Item Manager list
  selectedFilterCategoryId = signal<string>('all');

  filteredMenuItems = computed(() => {
    const list = this.menuItems();
    const filterId = this.selectedFilterCategoryId();
    if (filterId === 'all') return list;
    return list.filter(item => item.categoryId === filterId);
  });

  // --- Actions ---

  selectTab(tabName: string) {
    this.activeTab.set(tabName);
    this.editingCategoryId.set(null);
    this.editingItemId.set(null);
  }

  // Categories
  handleAddCategory() {
    if (!this.newCategoryName().trim()) return;
    const rId = this.activeRestaurant()?.id || 'r1';
    this.categoryService.addCategory({
      restaurantId: rId,
      name: this.newCategoryName().trim(),
      icon: this.newCategoryIcon()
    });
    this.newCategoryName.set('');
  }

  editCategory(cat: Category) {
    this.editingCategoryId.set(cat.id);
    this.editingCategoryName.set(cat.name);
  }

  handleSaveCategory() {
    if (this.editingCategoryId()) {
      this.categoryService.updateCategory(this.editingCategoryId()!, this.editingCategoryName());
      this.editingCategoryId.set(null);
    }
  }

  deleteCategory(id: string) {
    if (confirm('Are you sure you want to delete this category? All dishes inside will lose their category.')) {
      this.categoryService.deleteCategory(id);
    }
  }

  // Dishes / Items
  toggleItemAvailability(itemId: string) {
    this.menuService.toggleAvailability(itemId);
  }

  handleAddItem() {
    if (!this.newItemName().trim() || !this.newItemCategoryId()) {
      alert('Please fill out dish title and select a category.');
      return;
    }
    this.menuService.addMenuItem({
      categoryId: this.newItemCategoryId(),
      name: this.newItemName().trim(),
      price: this.newItemPrice(),
      description: this.newItemDescription().trim(),
      image: this.newItemImage().trim(),
      isAvailable: true,
      isVeg: this.newItemIsVeg(),
      spicyLevel: this.newItemSpicyLevel()
    });

    
    // Reset Form
    this.newItemName.set('');
    this.newItemPrice.set(12.00);
    this.newItemDescription.set('');
    this.newItemIsVeg.set(true);
    this.newItemSpicyLevel.set(0);
  }
  handleImageFileSelected(event: Event) {
      const input = event.target as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) return;

      // Validate it's actually an image
      if (!file.type.startsWith('image/')) {
        alert('Please select a valid image file.');
        return;
      }

      // Max 5MB guard
      if (file.size > 5 * 1024 * 1024) {
        alert('Image is too large. Please keep it under 5MB.');
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result as string;
        this.imageUploadPreview.set(base64);
        this.newItemImage.set(base64); // so handleAddItem() just uses newItemImage() as before
      };
      reader.readAsDataURL(file);
  }

  clearImageSelection() {
      this.imageUploadPreview.set('');
      this.newItemImage.set('');
  }

  deleteMenuItem(id: string) {
    if (confirm('Delete this dish? This cannot be undone.')) {
      this.menuService.deleteMenuItem(id);
    }
  }

  // QR Print/Download Simulator
  simulateQrDownload() {
    this.qrDownloadSimulated.set(true);
    setTimeout(() => {
      this.qrDownloadSimulated.set(false);
      alert('High-resolution Vector PDF export generated successfully. Download initiated.');
    }, 1500);
  }

  simulateQrPrint() {
    alert('Preparing print layout. Routing table margins to local printer spool...');
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/']);
  }
}
