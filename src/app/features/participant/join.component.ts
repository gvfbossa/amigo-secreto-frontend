import { Component, DestroyRef, effect, OnDestroy, OnInit, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { Group } from '../../core/models/api.models';
import { UUID_PATTERN } from '../../core/config/product';
import { participantForm, participantInput } from '../../shared/utils/forms';
import { apiError, errorMessage } from '../../shared/utils/errors';
import { ParticipantFieldsComponent } from '../../shared/components/participant-fields.component';
import { EventDetailsComponent } from '../../shared/components/event-details.component';
import { NoticeComponent } from '../../shared/components/notice.component';
import { LoadingComponent } from '../../shared/components/loading.component';
@Component({
  selector: 'app-join',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ParticipantFieldsComponent,
    EventDetailsComponent,
    NoticeComponent,
    LoadingComponent,
  ],
  templateUrl: './join.component.html',
})
export class JoinComponent implements OnInit, OnDestroy {
  readonly id: string;
  readonly group = signal<Group | null>(null);
  readonly joined = signal(false);
  readonly confirmed = signal(false);
  readonly organizes = signal(false);
  readonly checking = signal(false);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly form = participantForm();
  private alive = true;
  constructor(
    private api: ApiService,
    readonly auth: AuthService,
    route: ActivatedRoute,
    private destroyRef: DestroyRef,
  ) {
    this.id = route.snapshot.paramMap.get('groupId') ?? '';
    effect(() => {
      const revision = this.auth.state.revision();
      if (this.auth.state.status() === 'authenticated') void this.membership(revision);
      else {
        this.joined.set(false);
        this.confirmed.set(false);
        this.organizes.set(false);
      }
    });
  }
  ngOnInit(): void {
    void this.load();
  }
  async membership(revision = this.auth.state.revision()): Promise<void> {
    this.checking.set(true);
    try {
      const list = await firstValueFrom(this.api.mine().pipe(takeUntilDestroyed(this.destroyRef)));
      if (this.alive && revision === this.auth.state.revision()) {
        this.joined.set(list.participating.some((g) => g.id === this.id));
        this.organizes.set(list.administered.some((g) => g.id === this.id));
      }
    } catch (error) {
      if (this.alive && revision === this.auth.state.revision())
        this.error.set(errorMessage(error));
    } finally {
      if (this.alive) this.checking.set(false);
    }
  }
  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    if (!UUID_PATTERN.test(this.id)) {
      this.error.set('Este convite tem um identificador inválido. Confira o link recebido.');
      this.loading.set(false);
      return;
    }
    try {
      this.group.set(
        await firstValueFrom(
          this.api.publicGroup(this.id).pipe(takeUntilDestroyed(this.destroyRef)),
        ),
      );
    } catch (error) {
      this.group.set(null);
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
  async join(): Promise<void> {
    if (this.busy() || this.auth.state.status() !== 'authenticated') return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.api.join(this.id, participantInput(this.form)));
      if (!this.alive) return;
      this.joined.set(true);
      this.confirmed.set(true);
      this.form.reset();
    } catch (error) {
      if (this.alive) {
        this.error.set(errorMessage(error, this.form));
        if (apiError(error).code === 'ALREADY_PARTICIPATING') this.joined.set(true);
        else await this.load();
        this.error.set(errorMessage(error, this.form));
      }
    } finally {
      this.busy.set(false);
    }
  }
  ngOnDestroy(): void {
    this.alive = false;
    this.form.reset();
    this.confirmed.set(false);
  }
}
