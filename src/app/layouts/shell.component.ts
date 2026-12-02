import { ButtonComponent } from '../shared/components/button.component';
import { Component, signal } from '@angular/core';
import { RouterLink, RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { PRODUCT } from '../core/config/product';
import { IconComponent } from '../shared/components/icon.component';
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [ButtonComponent, RouterLink, RouterOutlet, IconComponent],
  template: ` <a class="skip-link" href="#main-content">Pular para o conteúdo</a>
    <header class="site-header">
      <nav class="container nav-bar" aria-label="Navegação principal">
        <a class="brand" routerLink="/" aria-label="Operação Noel — início"
          ><span class="brand-icon"><app-icon name="gift" [size]="25" /></span
          ><span>{{ product.name }}<small>AMIGO SECRETO · EDIÇÃO DE NATAL</small></span></a
        >
        <div class="nav-desktop">
          <a routerLink="/" fragment="como-funciona">Como funciona</a
          ><a routerLink="/meus-grupos">Administrar meus grupos</a
          ><a routerLink="/meu-segredo"><app-icon name="lock" [size]="16" />Meu segredo</a
          ><a appButton class="btn btn-outline btn-sm" routerLink="/criar-grupo"
            ><app-icon name="plus" [size]="17" />Criar grupo</a
          >
        </div>
        <button
          class="icon-button nav-toggle"
          aria-label="Abrir navegação"
          [attr.aria-expanded]="menu()"
          aria-controls="mobile-menu"
          (click)="menu.set(!menu())"
        >
          <app-icon [name]="menu() ? 'x' : 'menu'" />
        </button>
      </nav>
      @if (menu()) {
        <nav id="mobile-menu" class="mobile-menu container" aria-label="Navegação móvel">
          <a routerLink="/" fragment="como-funciona">Como funciona</a
          ><a routerLink="/meus-grupos">Administrar meus grupos</a
          ><a routerLink="/meu-segredo">Meu segredo</a><a routerLink="/criar-grupo">Criar grupo</a>
        </nav>
      }
    </header>
    <main id="main-content" tabindex="-1"><router-outlet /></main>
    <footer class="site-footer container">
      <a class="brand footer-brand" routerLink="/"><app-icon name="gift" />{{ product.name }}</a
      ><span>{{ product.footer }}</span
      ><span class="footer-love"
        ><app-icon name="heart" [size]="15" />O segredo faz parte da diversão.</span
      >
    </footer>`,
})
export class ShellComponent {
  readonly product = PRODUCT;
  readonly menu = signal(false);
  constructor(router: Router) {
    router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.menu.set(false);
        // Hide sensitive pages on route changes and focus the new main region.
        setTimeout(() => document.getElementById('main-content')?.focus({ preventScroll: true }));
      });
  }
}
