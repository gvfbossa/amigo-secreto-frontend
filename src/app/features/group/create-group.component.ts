import { Component, OnDestroy, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom, Subscription } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { AdminHistoryService } from '../../core/services/admin-history.service';
import { Group, ParticipantAccess } from '../../core/models/api.models';
import {
  eventForm,
  groupInput,
  participantForm,
  participantInput,
  passwordValidators,
} from '../../shared/utils/forms';
import { passwordRequirements } from '../../shared/utils/password';
import { optionalPhone } from '../../shared/utils/whatsapp';
import { apiError, errorMessage } from '../../shared/utils/errors';
import { CardComponent } from '../../shared/components/card.component';
import { ButtonComponent } from '../../shared/components/button.component';
import { EventFieldsComponent } from '../../shared/components/event-fields.component';
import { FieldErrorComponent } from '../../shared/components/field-error.component';
import { ParticipantFieldsComponent } from '../../shared/components/participant-fields.component';
import { PhoneFieldComponent } from '../../shared/components/phone-field.component';
import { PrivateAccessComponent } from '../../shared/components/private-access.component';
import { AdminAccessComponent } from '../../shared/components/admin-access.component';
import { IconComponent } from '../../shared/components/icon.component';
import { NoticeComponent } from '../../shared/components/notice.component';
import { InviteComponent } from '../../shared/components/invite.component';
@Component({
  selector: 'app-create-group',
  standalone: true,
  imports: [
    CardComponent,
    ButtonComponent,
    ReactiveFormsModule,
    RouterLink,
    EventFieldsComponent,
    FieldErrorComponent,
    ParticipantFieldsComponent,
    PhoneFieldComponent,
    PrivateAccessComponent,
    AdminAccessComponent,
    IconComponent,
    NoticeComponent,
    InviteComponent,
  ],
  templateUrl: './create-group.component.html',
})
export class CreateGroupComponent implements OnDestroy {
  readonly form = eventForm();
  readonly password = new FormControl('', { nonNullable: true, validators: passwordValidators });
  readonly participate = new FormControl(false, { nonNullable: true });
  readonly participant = participantForm();
  readonly phone = new FormControl('', { nonNullable: true, validators: [optionalPhone] });
  readonly busy = signal(false);
  readonly error = signal('');
  readonly visible = signal(false);
  readonly created = signal<Group | null>(null);
  readonly individual = signal<ParticipantAccess | null>(null);
  individualPhone = '';
  private readonly subscriptions = new Subscription();
  constructor(
    private api: ApiService,
    readonly history: AdminHistoryService,
  ) {
    this.participant.disable();
    this.phone.disable();
    this.subscriptions.add(
      this.participate.valueChanges.subscribe((enabled) => {
        if (enabled) {
          this.participant.enable();
          this.phone.enable();
          if (this.participant.controls.name.pristine)
            this.participant.controls.name.setValue(this.form.controls.organizerName.value);
        } else {
          this.participant.disable();
          this.phone.disable();
        }
      }),
    );
    this.subscriptions.add(
      this.form.controls.organizerName.valueChanges.subscribe((name) => {
        if (this.participate.value && this.participant.controls.name.pristine)
          this.participant.controls.name.setValue(name);
      }),
    );
  }
  get requirements() {
    return passwordRequirements(this.password.value);
  }
  get requirementsMet(): number {
    return this.requirements.filter((rule) => rule.met).length;
  }
  get invalid(): boolean {
    return (
      this.form.invalid ||
      this.password.invalid ||
      (this.participate.value && (this.participant.invalid || this.phone.invalid))
    );
  }
  async submit(): Promise<void> {
    if (this.busy()) return;
    this.form.markAllAsTouched();
    this.password.markAsTouched();
    if (this.participate.value) {
      this.participant.markAllAsTouched();
      this.phone.markAsTouched();
    }
    if (this.invalid) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const r = await firstValueFrom(
        this.api.create({
          ...groupInput(this.form),
          adminPassword: this.password.value,
          ...(this.participate.value
            ? { organizerParticipant: participantInput(this.participant) }
            : {}),
        }),
      );
      this.history.remember(r.group);
      this.individual.set(r.organizerParticipant);
      this.individualPhone = r.organizerParticipant ? this.phone.value : '';
      this.created.set(r.group);
      this.password.reset();
      this.phone.reset();
      this.participant.reset();
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch (e) {
      this.error.set(errorMessage(e, this.form));
      for (const field of apiError(e).errors ?? []) {
        const control =
          field.field === 'adminPassword'
            ? this.password
            : field.field.startsWith('organizerParticipant.')
              ? this.participant.get(field.field.slice('organizerParticipant.'.length))
              : null;
        control?.setErrors({ ...control.errors, server: field.message });
        control?.markAsTouched();
      }
    } finally {
      this.busy.set(false);
    }
  }
  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    this.password.reset();
    this.phone.reset();
    this.individualPhone = '';
    this.individual.set(null);
  }
}
