import { Component } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { LoadingComponent } from '../shared/components/loading.component';
import { safeReturnTo } from '../shared/utils/navigation';
@Component({
  selector: 'app-authenticated',
  standalone: true,
  imports: [RouterOutlet, RouterLink, LoadingComponent],
  template: `
    @if (auth.state.status() === 'authenticated') {
      @for (userId of [auth.state.user()?.id]; track userId) {
        <router-outlet />
      }
    } @else if (auth.state.status() === 'anonymous') {
      <section class="container page-section error-page">
        <h1>Entre novamente para continuar</h1>
        <p>Sua sessão terminou. Seus grupos continuam na sua conta.</p>
        <a class="btn btn-primary" routerLink="/entrar" [queryParams]="{ returnTo: destination }"
          >Entrar na minha conta</a
        >
      </section>
    } @else if (auth.state.status() === 'unavailable') {
      <section class="container page-section error-page">
        <h1>Vamos tentar de novo?</h1>
        <p>Não foi possível verificar sua conta. Sua sessão não foi encerrada.</p>
        <button class="btn btn-primary" (click)="retry()" [disabled]="busy">
          {{ busy ? 'Verificando…' : 'Tentar novamente' }}
        </button>
      </section>
    } @else {
      <section class="container page-section"><app-loading /></section>
    }
  `,
})
export class AuthenticatedComponent {
  busy = false;
  constructor(
    readonly auth: AuthService,
    private router: Router,
  ) {}
  get destination(): string {
    return safeReturnTo(this.router.url);
  }
  async retry(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.auth.restore();
    } finally {
      this.busy = false;
    }
  }
}
