import { Component, DestroyRef, Input, OnChanges, OnDestroy, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../core/services/auth.service';
import { ApiService } from '../../core/services/api.service';
import { Participant } from '../../core/models/api.models';
import { ModalComponent } from '../../shared/components/modal.component';
import { NoticeComponent } from '../../shared/components/notice.component';
import { FieldErrorComponent } from '../../shared/components/field-error.component';
import { ParticipantFieldsComponent } from '../../shared/components/participant-fields.component';
import { notBlank, participantForm, participantInput } from '../../shared/utils/forms';
import { apiError, errorMessage } from '../../shared/utils/errors';

@Component({
  selector: 'app-participant-settings',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    ModalComponent,
    NoticeComponent,
    FieldErrorComponent,
    ParticipantFieldsComponent,
  ],
  templateUrl: './participant-settings.component.html',
})
export class ParticipantSettingsComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) groupId = '';
  readonly participant = signal<Participant | null>(null);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly dialog = signal<'profile' | 'suggestions' | null>(null);
  readonly error = signal('');
  readonly modalError = signal('');
  readonly success = signal('');
  readonly profileForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [notBlank, Validators.maxLength(100)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [notBlank, Validators.email, Validators.maxLength(254)],
    }),
  });
  readonly suggestionsForm = participantForm();
  private alive = true;
  constructor(
    readonly auth: AuthService,
    private api: ApiService,
    private destroyRef: DestroyRef,
  ) {}
  ngOnChanges(): void {
    void this.load();
  }
  async load(): Promise<void> {
    const group = this.groupId;
    this.loading.set(true);
    this.error.set('');
    this.participant.set(null);
    try {
      const value = await firstValueFrom(
        this.api.myParticipation(group).pipe(takeUntilDestroyed(this.destroyRef)),
      );
      if (this.alive && group === this.groupId) this.participant.set(value);
    } catch (error) {
      if (this.alive && group === this.groupId) this.error.set(errorMessage(error));
    } finally {
      if (this.alive && group === this.groupId) this.loading.set(false);
    }
  }
  open(kind: 'profile' | 'suggestions'): void {
    if (this.busy() || (kind === 'suggestions' && !this.participant())) return;
    this.modalError.set('');
    this.success.set('');
    if (kind === 'profile') {
      const user = this.auth.state.user();
      this.profileForm.reset({ name: user?.name ?? '', email: user?.email ?? '' });
    } else
      this.suggestionsForm.reset({ giftSuggestions: this.participant()?.giftSuggestions ?? '' });
    this.dialog.set(kind);
  }
  close(): void {
    if (this.busy()) return;
    this.dialog.set(null);
    this.modalError.set('');
    this.profileForm.reset();
    this.suggestionsForm.reset();
  }
  async saveProfile(): Promise<void> {
    if (this.busy()) return;
    this.profileForm.controls.email.setValue(this.profileForm.controls.email.value.trim());
    this.profileForm.markAllAsTouched();
    if (this.profileForm.invalid) return;
    this.busy.set(true);
    this.modalError.set('');
    try {
      await this.auth.updateProfile(this.profileForm.getRawValue());
      if (this.alive) {
        this.busy.set(false);
        this.close();
        this.success.set('Seus dados foram atualizados.');
      }
    } catch (error) {
      if (this.alive)
        this.modalError.set(
          apiError(error).code === 'EMAIL_UNAVAILABLE'
            ? 'Este e-mail já está em uso. Escolha outro endereço.'
            : errorMessage(error, this.profileForm),
        );
    } finally {
      this.busy.set(false);
    }
  }
  async saveSuggestions(remove = false): Promise<void> {
    if (this.busy()) return;
    this.suggestionsForm.markAllAsTouched();
    if (!remove && this.suggestionsForm.invalid) return;
    const input = remove ? { giftSuggestions: null } : participantInput(this.suggestionsForm);
    const group = this.groupId;
    this.busy.set(true);
    this.modalError.set('');
    try {
      const value = await firstValueFrom(
        this.api.updateMyParticipation(group, input).pipe(takeUntilDestroyed(this.destroyRef)),
      );
      if (this.alive && group === this.groupId) {
        this.participant.set(value);
        this.busy.set(false);
        this.close();
        this.success.set(
          value.giftSuggestions
            ? 'Suas sugestões foram atualizadas.'
            : 'Suas sugestões foram removidas.',
        );
      }
    } catch (error) {
      if (this.alive && group === this.groupId)
        this.modalError.set(errorMessage(error, this.suggestionsForm));
    } finally {
      this.busy.set(false);
    }
  }
  ngOnDestroy(): void {
    this.alive = false;
    this.participant.set(null);
    this.profileForm.reset();
    this.suggestionsForm.reset();
  }
}
