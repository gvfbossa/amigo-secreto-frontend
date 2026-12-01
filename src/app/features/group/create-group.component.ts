import { CardComponent } from '../../shared/components/card.component';
import { ButtonComponent } from '../../shared/components/button.component';
import { Component, OnDestroy, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { Group } from '../../core/models/api.models';
import { eventForm, groupInput, passwordValidators } from '../../shared/utils/forms';
import { errorMessage } from '../../shared/utils/errors';
import { EventFieldsComponent } from '../../shared/components/event-fields.component';
import { FieldErrorComponent } from '../../shared/components/field-error.component';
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
    IconComponent,
    NoticeComponent,
    InviteComponent,
  ],
  templateUrl: './create-group.component.html',
})
export class CreateGroupComponent implements OnDestroy {
  readonly form = eventForm();
  readonly password = new FormControl('', { nonNullable: true, validators: passwordValidators });
  readonly busy = signal(false);
  readonly error = signal('');
  readonly visible = signal(false);
  readonly created = signal<Group | null>(null);
  constructor(private api: ApiService) {}
  async submit(): Promise<void> {
    if (this.busy()) return;
    this.form.markAllAsTouched();
    this.password.markAsTouched();
    if (this.form.invalid || this.password.invalid) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const r = await firstValueFrom(
        this.api.create({ ...groupInput(this.form), adminPassword: this.password.value }),
      );
      this.created.set(r.group);
      this.password.reset();
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch (e) {
      this.error.set(errorMessage(e, this.form));
    } finally {
      this.busy.set(false);
    }
  }
  ngOnDestroy(): void {
    this.password.reset();
  }
}
