import { CardComponent } from '../../shared/components/card.component';
import { ButtonComponent } from '../../shared/components/button.component';
import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { CredentialsService } from '../../core/services/credentials.service';
import { IndividualResult } from '../../core/models/api.models';
import { TOKEN_PATTERN } from '../../core/config/product';
import { errorMessage } from '../../shared/utils/errors';
import { IconComponent } from '../../shared/components/icon.component';
import { NoticeComponent } from '../../shared/components/notice.component';
import { LoadingComponent } from '../../shared/components/loading.component';
import { GiftComponent } from '../../shared/components/gift.component';
import { CountdownComponent } from '../../shared/components/countdown.component';
import { EventDetailsComponent } from '../../shared/components/event-details.component';
@Component({
  selector: 'app-result',
  standalone: true,
  imports: [
    CardComponent,
    ButtonComponent,
    ReactiveFormsModule,
    IconComponent,
    NoticeComponent,
    LoadingComponent,
    GiftComponent,
    CountdownComponent,
    EventDetailsComponent,
  ],
  templateUrl: './result.component.html',
})
export class ResultComponent implements OnInit, OnDestroy {
  readonly key = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(TOKEN_PATTERN)],
  });
  readonly result = signal<IndividualResult | null>(null);
  readonly revealed = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly visible = signal(false);
  constructor(
    private api: ApiService,
    private credentials: CredentialsService,
  ) {}
  ngOnInit(): void {
    if (this.credentials.participantToken()) void this.load();
  }
  async submit(): Promise<void> {
    this.key.markAsTouched();
    if (this.key.invalid || this.busy()) return;
    this.result.set(null);
    this.revealed.set(false);
    this.credentials.participantToken.set(this.key.value);
    this.key.reset();
    await this.load();
  }
  async load(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.revealed.set(false);
    this.result.set(null);
    try {
      this.result.set(await firstValueFrom(this.api.result()));
    } catch (e) {
      this.result.set(null);
      this.credentials.clearParticipant();
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
  reveal(): void {
    if (this.result()?.status === 'DRAWN' && this.result()?.recipient) this.revealed.set(true);
  }
  changeAccess(): void {
    this.result.set(null);
    this.revealed.set(false);
    this.credentials.clearParticipant();
    this.error.set('');
    this.key.reset();
  }
  ngOnDestroy(): void {
    this.changeAccess();
  }
}
