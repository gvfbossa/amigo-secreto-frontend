import { Component, DestroyRef, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../core/services/auth.service';
import { ParticipantSettingsComponent } from './participant-settings.component';
import { ApiService } from '../../core/services/api.service';
import { IndividualResult } from '../../core/models/api.models';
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
    ParticipantSettingsComponent,
    RouterLink,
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
  readonly id: string;
  readonly result = signal<IndividualResult | null>(null);
  readonly revealed = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  private alive = true;
  constructor(
    private api: ApiService,
    route: ActivatedRoute,
    private destroyRef: DestroyRef,
    readonly auth: AuthService,
  ) {
    this.id = route.snapshot.paramMap.get('groupId') ?? '';
  }
  ngOnInit(): void {
    void this.load();
  }
  async load(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.result.set(null);
    this.revealed.set(false);
    try {
      const result = await firstValueFrom(
        this.api.result(this.id).pipe(takeUntilDestroyed(this.destroyRef)),
      );
      if (this.alive) this.result.set(result);
    } catch (error) {
      if (this.alive) this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
  reveal(): void {
    if (this.result()?.status === 'DRAWN' && this.result()?.recipient) this.revealed.set(true);
  }
  ngOnDestroy(): void {
    this.alive = false;
    this.result.set(null);
    this.revealed.set(false);
  }
}
