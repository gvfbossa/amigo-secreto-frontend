import { ButtonComponent } from '../shared/components/button.component';
import { Component, OnInit, signal } from '@angular/core';
import { RouterLink, RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { NoticeComponent } from '../shared/components/notice.component';
import { errorMessage } from '../shared/utils/errors';
import { NgTemplateOutlet } from '@angular/common';
import { PRODUCT } from '../core/config/product';
import { IconComponent } from '../shared/components/icon.component';
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    ButtonComponent,
    RouterLink,
    RouterOutlet,
    IconComponent,
    NoticeComponent,
    NgTemplateOutlet,
  ],
  template: ` <a class="skip-link" href="#main-content">Pular para o conteúdo</a>
    <header class="site-header">
      <nav class="container nav-bar" aria-label="Navegação principal">
        <a class="brand" routerLink="/" aria-label="Operação Noel — início"
          ><span class="brand-icon"><app-icon name="gift" [size]="25" /></span
          ><span>{{ product.name }}<small>AMIGO SECRETO · EDIÇÃO DE NATAL</small></span></a
        >
        <div class="nav-desktop"><ng-container [ngTemplateOutlet]="navigation" /></div>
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
          <ng-container [ngTemplateOutlet]="navigation" />
        </nav>
      }
    </header>
    <ng-template #navigation
      ><a routerLink="/" fragment="como-funciona">Como funciona</a
      ><a routerLink="/meus-grupos">Meus grupos</a
      ><a appButton class="btn btn-outline btn-sm" routerLink="/criar-grupo"
        ><app-icon name="plus" [size]="17" />Criar grupo</a
      >
      @if (auth.state.status() === 'authenticated') {
        <button class="text-button" [disabled]="leaving()" (click)="logout()">
          <app-icon name="logout" [size]="16" />{{ leaving() ? 'Saindo…' : 'Sair' }}
        </button>
      } @else if (auth.state.status() !== 'unchecked') {
        <a routerLink="/entrar">Entrar</a><a routerLink="/cadastro">Criar conta</a>
      } @else {
        <span class="small muted" role="status">Verificando acesso…</span>
      }
    </ng-template>
    <div class="container"><app-notice [message]="logoutError()" /></div>
    <main id="main-content" tabindex="-1"><router-outlet /></main>
    <footer class="site-footer container">
  <a class="brand footer-brand" routerLink="/">
    <app-icon name="gift" />
    {{ product.name }}
  </a>

  <span>O segredo faz parte da diversão.</span>

  <div class="footer-divider"></div>

  <div class="footer-company">
    <span>Um produto desenvolvido por</span>

    <a
      class="footer-company-name"
      href="https://www.bossawebsolutions.com.br"
      target="_blank"
      rel="noopener noreferrer"
    >
      Bossa Web Solutions
      <span aria-hidden="true">↗</span>
    </a>
  </div>

  <div class="footer-commercial">
    <strong>Gostaria de ter um projeto personalizado?</strong>

    <span>Transformamos suas ideias em soluções digitais.</span>

    <a
      class="footer-whatsapp"
      href="https://wa.me/5511953468808?text=Olá!%20Conheci%20a%20Bossa%20Web%20Solutions%20através%20do%20Operação%20Surpresa%20e%20gostaria%20de%20conversar%20sobre%20um%20projeto%20personalizado."
      target="_blank"
      rel="noopener noreferrer"
    >
      Fale conosco pelo WhatsApp
    </a>
  </div>

  <div class="footer-divider"></div>

  <div class="footer-legal">
    <span>
      © {{ currentYear }} Bossa Web Solutions.
      Todos os direitos reservados.
    </span>
    <span>CNPJ: 55.691.682/0001-18</span>
  </div>
</footer>`,
})
export class ShellComponent implements OnInit {
  readonly leaving = signal(false);
  readonly logoutError = signal('');
  ngOnInit(): void {
    void this.auth.ensure();
  }
  async logout(): Promise<void> {
    if (this.leaving()) return;
    this.leaving.set(true);
    this.logoutError.set('');
    try {
      await this.auth.logout();
      this.menu.set(false);
      await this.router.navigate(['/']);
    } catch (error) {
      this.logoutError.set(
        errorMessage(error) + ' Não foi possível confirmar a saída. Tente novamente.',
      );
    } finally {
      this.leaving.set(false);
    }
  }
  readonly currentYear = new Date().getFullYear();
  readonly product = PRODUCT;
  readonly menu = signal(false);
  constructor(
    private router: Router,
    readonly auth: AuthService,
  ) {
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
