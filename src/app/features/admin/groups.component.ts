import { Component, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AdminHistoryService } from '../../core/services/admin-history.service';
import { CredentialsService } from '../../core/services/credentials.service';
import { ApiService } from '../../core/services/api.service';
import { administrativeId } from '../../shared/utils/links';
import { errorMessage } from '../../shared/utils/errors';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { NoticeComponent } from '../../shared/components/notice.component';
import { IconComponent } from '../../shared/components/icon.component';
@Component({
  selector: 'app-admin-groups',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, EmptyStateComponent, NoticeComponent, IconComponent],
  template: `<section class="container page-section history-page">
    <span class="eyebrow">Seus encontros, neste navegador</span>
    <h1>Administrar meus grupos</h1>
    <p>Volte aos grupos que você criou ou administrou aqui. Sua senha não fica neste histórico.</p>
    <app-notice [message]="history.warning()" kind="info" /><app-notice [message]="error()" />
    @if (!history.groups().length) {
      <div class="card">
        <app-empty-state
          icon="gift"
          title="Sua próxima missão começa aqui"
          message="Seus grupos aparecerão neste navegador depois de criar um grupo ou entrar na administração."
        >
          <a class="btn btn-primary" routerLink="/criar-grupo">Criar meu grupo</a></app-empty-state
        >
      </div>
    } @else {
      <ul class="history-list">
        @for (group of history.groups(); track group.id) {
          <li class="card">
            <div>
              <h2>{{ group.name }}</h2>
              <p class="small muted">Disponível neste navegador</p>
            </div>
            <div class="button-row">
              <button
                class="btn btn-primary btn-sm"
                type="button"
                [disabled]="!!busy()"
                (click)="open(group.id)"
              >
                Administrar
              </button>
              <button
                class="icon-button"
                type="button"
                [attr.aria-label]="'Remover ' + group.name + ' do histórico'"
                (click)="history.forget(group.id)"
              >
                <app-icon name="trash" />
              </button>
            </div>
          </li>
        }
      </ul>
      <p class="small muted">
        Remover desta lista não exclui o grupo nem altera seus participantes.
      </p>
    }
    <section class="card other-group">
      <h2>Acessar outro grupo</h2>
      <form (submit)="$event.preventDefault(); openOther()" novalidate>
        <label for="other-group">Link ou identificador do grupo</label>
        <input
          id="other-group"
          [formControl]="identifier"
          spellcheck="false"
          autocomplete="off"
          placeholder="Cole seu link administrativo ou UUID"
        />
        @if (invalidId()) {
          <small class="field-error" role="alert"
            >Informe um UUID válido ou um link deste site para o grupo.</small
          >
        }
        <div class="button-row">
          <button class="btn btn-secondary" type="submit" [disabled]="!!busy()">Continuar</button>
          <a class="text-link" routerLink="/organizador">Entrar com minha senha</a>
        </div>
      </form>
    </section>
  </section>`,
})
export class AdminGroupsComponent {
  readonly identifier = new FormControl('', { nonNullable: true });
  readonly invalidId = signal(false);
  readonly error = signal('');
  readonly busy = signal('');
  constructor(
    readonly history: AdminHistoryService,
    private credentials: CredentialsService,
    private api: ApiService,
    private router: Router,
  ) {}
  async openOther(): Promise<void> {
    const id = administrativeId(this.identifier.value, window.location.origin);
    this.invalidId.set(!id);
    if (id) await this.open(id);
  }
  async open(id: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(id);
    this.error.set('');
    const session = !!this.credentials.adminToken(id);
    try {
      const group = await firstValueFrom(
        session ? this.api.adminGroup(id) : this.api.publicGroup(id),
      );
      // Consultar um UUID público não o transforma em grupo administrado; só atualizar nome já conhecido.
      if (session || this.history.groups().some((item) => item.id === group.id))
        this.history.remember(group);
      await this.router.navigate(
        session ? ['/grupos', id, 'admin'] : ['/grupos', id, 'admin', 'entrar'],
      );
    } catch (e) {
      if (e instanceof HttpErrorResponse && e.status === 401)
        await this.router.navigate(['/grupos', id, 'admin', 'entrar']);
      else
        this.error.set(
          e instanceof HttpErrorResponse && e.status === 404
            ? 'Este grupo não foi encontrado. Você pode conferir o identificador ou remover apenas o registro do histórico.'
            : errorMessage(e),
        );
    } finally {
      this.busy.set('');
    }
  }
}
