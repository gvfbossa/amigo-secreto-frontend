import { Component, DestroyRef, OnDestroy, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { MyGroups } from '../../core/models/api.models';
import { invitationId } from '../../shared/utils/links';
import { errorMessage } from '../../shared/utils/errors';
import { EventDatePipe } from '../../shared/pipes/event-date.pipe';
import { LoadingComponent } from '../../shared/components/loading.component';
import { NoticeComponent } from '../../shared/components/notice.component';
@Component({
  selector: 'app-my-groups',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, EventDatePipe, LoadingComponent, NoticeComponent],
  template: ` <section class="container page-section history-page">
    <span class="eyebrow">Todos os seus encontros</span>
    <h1>Meus grupos</h1>
    <p>Olá, {{ auth.state.user()?.name }}. Sua próxima boa lembrança está por aqui.</p>
    <a class="btn btn-primary" routerLink="/criar-grupo">Criar meu grupo</a>
    <app-notice [message]="error()" />
    @if (loading()) {
      <app-loading />
    } @else if (groups(); as list) {
      @for (category of categories; track category.key) {
        <section class="my-group-section">
          <h2>{{ category.title }}</h2>
          @if (!list[category.key].length) {
            <div class="card">
              <p>{{ category.empty }}</p>
            </div>
          } @else {
            <ul class="history-list">
              @for (group of list[category.key]; track group.id) {
                <li class="card">
                  <div>
                    <h3>{{ group.name }}</h3>
                    <p class="small muted">
                      {{ group.eventDate | eventDate }} · {{ group.participantCount }} participantes
                    </p>
                    <span class="status-badge" [class.drawn]="group.status === 'DRAWN'">{{
                      group.status === 'OPEN' ? 'Inscrições abertas' : 'Sorteio realizado'
                    }}</span>
                  </div>
                  <a
                    class="btn btn-secondary btn-sm"
                    [routerLink]="[
                      '/grupos',
                      group.id,
                      category.key === 'administered' ? 'admin' : 'resultado',
                    ]"
                    >{{ category.key === 'administered' ? 'Administrar' : 'Meu amigo secreto' }}</a
                  >
                </li>
              }
            </ul>
          }
        </section>
      }
    } @else {
      <button class="btn btn-secondary" (click)="load()">Tentar novamente</button>
    }
    <section class="card other-group">
      <h2>Recebeu um convite?</h2>
      <p>
        Abra o link enviado pelo organizador ou cole-o aqui. Sua participação só será confirmada por
        você.
      </p>
      <form (submit)="$event.preventDefault(); openInvite()" novalidate>
        <label for="invitation">Link ou identificador do grupo</label
        ><input id="invitation" [formControl]="identifier" autocomplete="off" spellcheck="false" />
        @if (invalidId()) {
          <small class="field-error" role="alert"
            >Informe um identificador válido ou um convite deste site.</small
          >
        }
        <button class="btn btn-secondary" type="submit">Ver convite</button>
      </form>
    </section>
  </section>`,
})
export class MyGroupsComponent implements OnInit, OnDestroy {
  readonly groups = signal<MyGroups | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly identifier = new FormControl('', { nonNullable: true });
  readonly invalidId = signal(false);
  readonly categories = [
    {
      key: 'administered',
      title: 'Grupos que organizo',
      empty: 'Você ainda não organiza nenhum grupo. Que tal reunir sua turma?',
    },
    {
      key: 'participating',
      title: 'Grupos dos quais participo',
      empty: 'Você ainda não participa de um grupo. Peça o convite ao organizador.',
    },
  ] as const;
  constructor(
    private api: ApiService,
    readonly auth: AuthService,
    private router: Router,
    private destroyRef: DestroyRef,
  ) {}
  ngOnInit(): void {
    void this.load();
  }
  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.groups.set(
        await firstValueFrom(this.api.mine().pipe(takeUntilDestroyed(this.destroyRef))),
      );
    } catch (error) {
      this.groups.set(null);
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
  openInvite(): void {
    const id = invitationId(this.identifier.value, window.location.origin);
    this.invalidId.set(!id);
    if (id) void this.router.navigate(['/grupos', id]);
  }
  ngOnDestroy(): void {
    this.groups.set(null);
  }
}
