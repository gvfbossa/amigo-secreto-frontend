import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { CardComponent } from '../../shared/components/card.component';
import { ButtonComponent } from '../../shared/components/button.component';
import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PhoneFieldComponent } from '../../shared/components/phone-field.component';
import { optionalPhone } from '../../shared/utils/whatsapp';
import { participantInput } from '../../shared/utils/forms';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { Group, ParticipantAccess } from '../../core/models/api.models';
import { participantForm } from '../../shared/utils/forms';
import { errorMessage } from '../../shared/utils/errors';
import { IconComponent } from '../../shared/components/icon.component';
import { NoticeComponent } from '../../shared/components/notice.component';
import { LoadingComponent } from '../../shared/components/loading.component';
import { ParticipantFieldsComponent } from '../../shared/components/participant-fields.component';
import { EventDetailsComponent } from '../../shared/components/event-details.component';
import { PrivateAccessComponent } from '../../shared/components/private-access.component';
@Component({
  selector: 'app-join',
  standalone: true,
  imports: [
    EmptyStateComponent,
    CardComponent,
    ButtonComponent,
    RouterLink,
    ReactiveFormsModule,
    IconComponent,
    NoticeComponent,
    LoadingComponent,
    ParticipantFieldsComponent,
    PhoneFieldComponent,
    EventDetailsComponent,
    PrivateAccessComponent,
  ],
  templateUrl: './join.component.html',
})
export class JoinComponent implements OnInit, OnDestroy {
  readonly group = signal<Group | null>(null);
  readonly access = signal<ParticipantAccess | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly form = participantForm();
  readonly phone = new FormControl('', { nonNullable: true, validators: [optionalPhone] });
  accessPhone = '';
  readonly id: string;
  constructor(
    private api: ApiService,
    route: ActivatedRoute,
  ) {
    this.id = route.snapshot.paramMap.get('groupId') ?? '';
  }
  ngOnInit(): void {
    void this.load();
  }
  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.group.set(await firstValueFrom(this.api.publicGroup(this.id)));
    } catch (e) {
      this.group.set(null);
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }
  async join(): Promise<void> {
    if (this.busy()) return;
    this.form.markAllAsTouched();
    this.phone.markAsTouched();
    if (this.form.invalid || this.phone.invalid) return;
    this.busy.set(true);
    this.error.set('');
    try {
      this.access.set(await firstValueFrom(this.api.join(this.id, participantInput(this.form))));
      this.accessPhone = this.phone.value;
      this.phone.reset();
      this.form.reset();
    } catch (e) {
      const message = errorMessage(e, this.form);
      await this.load();
      this.error.set(message);
    } finally {
      this.busy.set(false);
    }
  }
  ngOnDestroy(): void {
    this.access.set(null);
    this.phone.reset();
    this.accessPhone = '';
  }
}
