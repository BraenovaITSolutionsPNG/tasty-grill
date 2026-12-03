import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Recipe, Product, Ingredient } from '../../core/models';

@Component({
  selector: 'kai-recipes',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Recipes</h1>
    </div>
    <div class="kai-card" style="padding:16px; margin-bottom:16px">
      <div class="row">
        <select class="select" [(ngModel)]="productId"><option [ngValue]="''">Select product…</option><option *ngFor="let p of products()" [ngValue]="p.id">{{ p.name }}</option></select>
        <select class="select" [(ngModel)]="ingredientId"><option [ngValue]="''">Select ingredient…</option><option *ngFor="let i of ingredients()" [ngValue]="i.id">{{ i.name }}</option></select>
        <input class="input" type="number" placeholder="Qty req." [(ngModel)]="qty" style="max-width:110px" />
        <button class="btn btn-primary" (click)="add()">Add</button>
      </div>
    </div>
    <div class="kai-card" style="padding:8px 16px">
      <table class="table">
        <thead><tr><th>Product</th><th>Ingredient</th><th>Qty</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let r of recipes()">
            <td>{{ prodName(r.productId) }}</td><td>{{ r.ingredientName || ingName(r.ingredientId) }}</td><td>{{ r.quantityRequired }}</td>
            <td><button class="btn btn-ghost small" (click)="remove(r)">Delete</button></td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="recipes().length === 0">No recipes yet.</p>
    </div>
  `,
  styles: [`h1 { font-size: 24px; } .small { padding: 4px 8px; font-size: 12px; }`],
})
export class RecipesComponent implements OnInit {
  private api = inject(ApiService);
  recipes = signal<Recipe[]>([]);
  products = signal<Product[]>([]);
  ingredients = signal<Ingredient[]>([]);
  productId = '';
  ingredientId = '';
  qty = 1;

  ngOnInit(): void {
    this.load();
    this.api.get<Product[]>('/api/products').subscribe((p) => this.products.set(p));
    this.api.get<Ingredient[]>('/api/inventory/ingredients').subscribe((i) => this.ingredients.set(i));
  }
  load(): void { this.api.get<Recipe[]>('/api/recipes').subscribe((r) => this.recipes.set(r)); }

  prodName(id: string): string { return this.products().find((p) => p.id === id)?.name ?? '—'; }
  ingName(id: string): string { return this.ingredients().find((i) => i.id === id)?.name ?? '—'; }

  add(): void {
    if (!this.productId || !this.ingredientId) return;
    this.api.post('/api/recipes', {
      productId: this.productId, ingredientId: this.ingredientId, quantityRequired: Number(this.qty),
    }).subscribe({ next: () => { this.productId = ''; this.ingredientId = ''; this.qty = 1; this.load(); } });
  }
  remove(r: Recipe): void {
    this.api.delete(`/api/recipes/${r.id}`).subscribe({ next: () => this.load() });
  }
}