import { Component, OnDestroy, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { Group } from '../../core/models/api.models';
import { eventForm, groupInput, participantForm, participantInput } from '../../shared/utils/forms';
import { errorMessage } from '../../shared/utils/errors';
import { EventFieldsComponent } from '../../shared/components/event-fields.component';
import { ParticipantFieldsComponent } from '../../shared/components/participant-fields.component';
import { IconComponent } from '../../shared/components/icon.component';
import { NoticeComponent } from '../../shared/components/notice.component';
import { InviteComponent } from '../../shared/components/invite.component';
import { AuthService } from '../../core/services/auth.service';
@Component({
  selector: 'app-create-group',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    EventFieldsComponent,
    ParticipantFieldsComponent,
    IconComponent,
    NoticeComponent,
    InviteComponent,
  ],
  templateUrl: './create-group.component.html',
})
export class CreateGroupComponent implements OnDestroy {
  readonly form = eventForm();
  readonly participate = new FormControl(false, { nonNullable: true });
  readonly participant = participantForm();
  readonly busy = signal(false);
  readonly error = signal('');
  readonly created = signal<Group | null>(null);
  readonly joined = signal(false);
  private alive = true;
  constructor(
    private api: ApiService,
    readonly auth: AuthService,
  ) {}
  get invalid(): boolean {
    return this.form.invalid || (this.participate.value && this.participant.invalid);
  }
  async submit(): Promise<void> {
    if (this.busy()) return;
    this.form.markAllAsTouched();
    if (this.participate.value) this.participant.markAllAsTouched();
    if (this.invalid) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const result = await firstValueFrom(
        this.api.create({
          ...groupInput(this.form),
          participate: this.participate.value,
          ...(this.participate.value ? participantInput(this.participant) : {}),
        }),
      );
      if (!this.alive) return;
      this.created.set(result.group);
      this.joined.set(!!result.organizerParticipant);
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch (error) {
      if (this.alive) this.error.set(errorMessage(error, this.form));
    } finally {
      this.busy.set(false);
    }
  }
  ngOnDestroy(): void {
    this.alive = false;
    this.created.set(null);
    this.participant.reset();
  }
}
