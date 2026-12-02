import { CardComponent } from '../../shared/components/card.component';
import { ButtonComponent } from '../../shared/components/button.component';
import { Component, DestroyRef, OnDestroy, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom, Subject, takeUntil } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  IndividualEntry,
  incomingIndividualEntry,
  parseIndividualFragment,
  removeIndividualFragment,
  takeInitialIndividualEntry,
} from '../../shared/utils/individual-entry';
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
  private version = 0;
  private readonly cancel = new Subject<void>();
  constructor(
    private api: ApiService,
    private credentials: CredentialsService,
    private route: ActivatedRoute,
    private destroyRef: DestroyRef,
  ) {}
  ngOnInit(): void {
    incomingIndividualEntry.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const entry = takeInitialIndividualEntry();
      if (entry) this.openEntry(entry);
    });
    const entry = takeInitialIndividualEntry();
    if (entry) this.openEntry(entry);
    else if (this.credentials.participantToken()) void this.load();
    this.route.fragment.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((fragment) => {
      if (!fragment) return;
      const incoming = parseIndividualFragment(fragment);
      removeIndividualFragment();
      this.openEntry(incoming);
    });
  }
  private openEntry(entry: IndividualEntry): void {
    this.changeAccess();
    if (entry.invalid || !entry.token) {
      this.error.set('Este link de acesso é inválido. Informe sua chave completa manualmente.');
      return;
    }
    this.credentials.participantToken.set(entry.token);
    void this.load();
    entry.token = null;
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
    const version = ++this.version;
    this.cancel.next();
    this.busy.set(true);
    this.error.set('');
    this.revealed.set(false);
    this.result.set(null);
    try {
      const result = await firstValueFrom(this.api.result().pipe(takeUntil(this.cancel)));
      if (version === this.version) this.result.set(result);
    } catch (e) {
      if (version !== this.version) return;
      this.result.set(null);
      this.credentials.clearParticipant();
      this.error.set(errorMessage(e));
    } finally {
      if (version === this.version) this.busy.set(false);
    }
  }
  reveal(): void {
    if (this.result()?.status === 'DRAWN' && this.result()?.recipient) this.revealed.set(true);
  }
  changeAccess(): void {
    ++this.version;
    this.cancel.next();
    this.busy.set(false);
    this.result.set(null);
    this.revealed.set(false);
    this.credentials.clearParticipant();
    this.error.set('');
    this.key.reset();
  }
  ngOnDestroy(): void {
    this.changeAccess();
    this.cancel.complete();
  }
}
