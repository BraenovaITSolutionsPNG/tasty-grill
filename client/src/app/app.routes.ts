import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/landing/landing.component').then((m) => m.LandingComponent),
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'signup',
    loadComponent: () => import('./features/auth/signup.component').then((m) => m.SignupComponent),
  },
  // Public digital menu + self-service ordering
  {
    path: 'menu/:restaurantId',
    loadComponent: () => import('./features/public/menu.component').then((m) => m.MenuComponent),
  },
  {
    path: 'order/:restaurantId',
    loadComponent: () => import('./features/public/order.component').then((m) => m.OrderComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./shell/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent) },
      { path: 'pos', loadComponent: () => import('./features/pos/pos.component').then((m) => m.PosComponent) },
      { path: 'orders', loadComponent: () => import('./features/orders/orders.component').then((m) => m.OrdersComponent) },
      { path: 'products', loadComponent: () => import('./features/products/products.component').then((m) => m.ProductsComponent) },
      { path: 'categories', loadComponent: () => import('./features/categories/categories.component').then((m) => m.CategoriesComponent) },
      { path: 'tables', loadComponent: () => import('./features/tables/tables.component').then((m) => m.TablesComponent) },
      { path: 'kitchen', loadComponent: () => import('./features/kitchen/kitchen.component').then((m) => m.KitchenComponent) },
      { path: 'inventory', loadComponent: () => import('./features/inventory/inventory.component').then((m) => m.InventoryComponent) },
      { path: 'recipes', loadComponent: () => import('./features/recipes/recipes.component').then((m) => m.RecipesComponent) },
      { path: 'shifts', loadComponent: () => import('./features/shifts/shifts.component').then((m) => m.ShiftsComponent) },
      { path: 'cashup', loadComponent: () => import('./features/cashup/cashup.component').then((m) => m.CashupComponent) },
      { path: 'staff', loadComponent: () => import('./features/staff/staff.component').then((m) => m.StaffComponent) },
      { path: 'reports', loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'loyalty', loadComponent: () => import('./features/loyalty/loyalty.component').then((m) => m.LoyaltyComponent) },
      { path: 'reservations', loadComponent: () => import('./features/reservations/reservations.component').then((m) => m.ReservationsComponent) },
      { path: 'promotions', loadComponent: () => import('./features/promotions/promotions.component').then((m) => m.PromotionsComponent) },
      { path: 'accounting', loadComponent: () => import('./features/accounting/accounting.component').then((m) => m.AccountingComponent) },
      { path: 'digital-menu', loadComponent: () => import('./features/digital-menu/digital-menu.component').then((m) => m.DigitalMenuComponent) },
      { path: 'online-order-settings', loadComponent: () => import('./features/online-order-settings/online-order-settings.component').then((m) => m.OnlineOrderSettingsComponent) },
      { path: 'year-end-close', loadComponent: () => import('./features/year-end-close/year-end-close.component').then((m) => m.YearEndCloseComponent) },
      { path: 'settings', loadComponent: () => import('./features/settings/settings.component').then((m) => m.SettingsComponent) },
      { path: 'subscription', loadComponent: () => import('./features/subscription/subscription.component').then((m) => m.SubscriptionComponent) },
      { path: 'messages', loadComponent: () => import('./features/messages/messages.component').then((m) => m.MessagesComponent) },
      { path: 'bills', loadComponent: () => import('./features/bills/bills.component').then((m) => m.BillsComponent) },
      { path: 'owner', loadComponent: () => import('./features/owner/owner.component').then((m) => m.OwnerComponent) },
      { path: 'admin', loadComponent: () => import('./features/admin/admin.component').then((m) => m.AdminComponent) },
    ],
  },
  { path: '**', redirectTo: '' },
];