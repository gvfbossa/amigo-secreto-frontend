import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { CardComponent } from '../../shared/components/card.component';
import { ButtonComponent } from '../../shared/components/button.component';
import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { ReactiveFormsModule, FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, firstValueFrom, forkJoin } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { AdminHistoryService } from '../../core/services/admin-history.service';
import { CredentialsService } from '../../core/services/credentials.service';
import { Group, Participant, Restriction } from '../../core/models/api.models';
import { EventForm, eventForm, groupInput, participantForm } from '../../shared/utils/forms';
import { errorMessage } from '../../shared/utils/errors';
import { IconComponent } from '../../shared/components/icon.component';
import { NoticeComponent } from '../../shared/components/notice.component';
import { LoadingComponent } from '../../shared/components/loading.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { InviteComponent } from '../../shared/components/invite.component';
import { EventDetailsComponent } from '../../shared/components/event-details.component';
import { EventFieldsComponent } from '../../shared/components/event-fields.component';
import { ParticipantFieldsComponent } from '../../shared/components/participant-fields.component';
import { PrivateAccessComponent } from '../../shared/components/private-access.component';
type Dialog =
  'edit' | 'add' | 'remove' | 'rotate' | 'restriction-remove' | 'draw' | 'access' | null;
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    EmptyStateComponent,
    CardComponent,
    ButtonComponent,
    ReactiveFormsModule,
    RouterLink,
    IconComponent,
    NoticeComponent,
    LoadingComponent,
    ModalComponent,
    InviteComponent,
    EventDetailsComponent,
    EventFieldsComponent,
    ParticipantFieldsComponent,
    PrivateAccessComponent,
  ],
  templateUrl: './dashboard.component.html',
})
export class DashboardComponent implements OnInit, OnDestroy {
  readonly id: string;
  readonly group = signal<Group | null>(null);
  readonly participants = signal<Participant[]>([]);
  readonly restrictions = signal<Restriction[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly modalError = signal('');
  readonly dialog = signal<Dialog>(null);
  readonly stale = signal(false);
  readonly participantForm = participantForm();
  editForm: EventForm = eventForm();
  readonly restrictionForm = new FormGroup({
    sourceId: new FormControl(0, { nonNullable: true, validators: [Validators.min(1)] }),
    targetId: new FormControl(0, { nonNullable: true, validators: [Validators.min(1)] }),
  });
  selectedParticipant: Participant | null = null;
  selectedRestriction: Restriction | null = null;
  privateToken = '';
  privateName = '';
  private expiryTimer: ReturnType<typeof setInterval> | undefined;
  constructor(
    private api: ApiService,
    private credentials: CredentialsService,
    private router: Router,
    route: ActivatedRoute,
    private history: AdminHistoryService,
  ) {
    this.id = route.snapshot.paramMap.get('groupId') ?? '';
  }
  ngOnInit(): void {
    void this.load();
    this.expiryTimer = setInterval(() => {
      if (!this.credentials.adminToken(this.id)) {
        this.clearPrivate();
        this.group.set(null);
        this.participants.set([]);
        this.restrictions.set([]);
        void this.router.navigate(['/grupos', this.id, 'admin', 'entrar']);
      }
    }, 1000);
  }
  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      await this.refresh();
    } catch (e) {
      this.group.set(null);
      this.participants.set([]);
      this.restrictions.set([]);
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }
  private async refresh(): Promise<void> {
    try {
      const data = await firstValueFrom(
        forkJoin({
          group: this.api.adminGroup(this.id),
          participants: this.api.participants(this.id),
          restrictions: this.api.restrictions(this.id),
        }),
      );
      this.group.set(data.group);
      this.history.remember(data.group);
      this.participants.set(data.participants);
      this.restrictions.set(data.restrictions);
      this.stale.set(false);
    } catch (e) {
      this.stale.set(true);
      throw e;
    }
  }
  get isOpen(): boolean {
    return this.group()?.status === 'OPEN';
  }
  name(id: number): string {
    return this.participants().find((p) => p.id === id)?.name ?? 'Participante removido';
  }
  open(dialog: Dialog, participant?: Participant, restriction?: Restriction): void {
    if (this.busy() || this.stale()) return;
    this.modalError.set('');
    this.error.set('');
    this.success.set('');
    this.selectedParticipant = participant ?? null;
    this.selectedRestriction = restriction ?? null;
    if (dialog === 'edit' && this.group()) this.editForm = eventForm(this.group()!);
    if (dialog === 'add') this.participantForm.reset();
    this.dialog.set(dialog);
  }
  close(): void {
    if (!this.busy()) {
      this.dialog.set(null);
      this.clearPrivate();
      this.modalError.set('');
      this.selectedParticipant = null;
      this.selectedRestriction = null;
    }
  }
  private clearPrivate(): void {
    this.privateToken = '';
    this.privateName = '';
  }
  // Every mutation is sent once. Only reads are used to reconcile failures/concurrency.
  private async mutate<T>(
    request: Observable<T>,
    message: string,
    form?: FormGroup,
  ): Promise<T | undefined> {
    if (this.busy() || this.stale()) return undefined;
    this.busy.set(true);
    this.error.set('');
    this.modalError.set('');
    this.success.set('');
    try {
      const value = await firstValueFrom(request);
      this.dialog.set(null);
      this.clearPrivate();
      this.success.set(message);
      try {
        await this.refresh();
      } catch {
        this.error.set(
          'A alteração foi concluída, mas os dados não puderam ser atualizados. Use “Atualizar dados”.',
        );
      }
      return value;
    } catch (e) {
      const message = errorMessage(e, form);
      if (this.dialog()) this.modalError.set(message);
      else this.error.set(message);
      try {
        await this.refresh();
        if (
          !this.isOpen &&
          this.dialog() &&
          this.dialog() !== 'edit' &&
          this.dialog() !== 'access'
        ) {
          this.dialog.set(null);
          this.modalError.set('');
          this.error.set(
            'O estado foi confirmado no servidor: este grupo já está sorteado. A composição e as restrições estão fechadas.',
          );
        }
      } catch {
        /* Preserve the original actionable error and block writes until refresh. */
      }
      return undefined;
    } finally {
      this.busy.set(false);
    }
  }
  async saveEvent(): Promise<void> {
    this.editForm.markAllAsTouched();
    if (this.editForm.valid)
      await this.mutate(
        this.api.update(this.id, groupInput(this.editForm)),
        'Informações do encontro atualizadas.',
        this.editForm,
      );
  }
  async addParticipant(): Promise<void> {
    this.participantForm.markAllAsTouched();
    if (this.participantForm.invalid) return;
    const a = await this.mutate(
      this.api.addParticipant(this.id, this.participantForm.getRawValue()),
      'Participante adicionado.',
      this.participantForm,
    );
    if (a) {
      this.privateToken = a.token;
      this.privateName = a.participant.name;
      this.dialog.set('access');
      this.participantForm.reset();
    }
  }
  async addRestriction(): Promise<void> {
    this.restrictionForm.markAllAsTouched();
    if (this.restrictionForm.invalid) return;
    const { sourceId, targetId } = this.restrictionForm.getRawValue();
    if (sourceId === targetId) {
      this.error.set('Escolha duas pessoas diferentes. Ninguém pode tirar a si mesmo.');
      return;
    }
    const r = await this.mutate(
      this.api.addRestriction(this.id, { sourceId, targetId }),
      'Restrição adicionada. A direção inversa continua permitida.',
      this.restrictionForm,
    );
    if (r) this.restrictionForm.reset();
  }
  async confirm(): Promise<void> {
    if (this.busy() || this.stale() || !this.isOpen) return;
    const d = this.dialog();
    if (d === 'remove' && this.selectedParticipant)
      await this.mutate(
        this.api.removeParticipant(this.id, this.selectedParticipant.id),
        'Participante removido. As restrições relacionadas também foram removidas.',
      );
    if (d === 'restriction-remove' && this.selectedRestriction)
      await this.mutate(
        this.api.removeRestriction(this.id, this.selectedRestriction.id),
        'Restrição removida.',
      );
    if (d === 'rotate' && this.selectedParticipant) {
      const name = this.selectedParticipant.name;
      const t = await this.mutate(
        this.api.rotate(this.id, this.selectedParticipant.id),
        'Novo acesso emitido. A chave anterior foi invalidada.',
      );
      if (t) {
        this.privateToken = t.token;
        this.privateName = name;
        this.dialog.set('access');
      }
    }
    if (d === 'draw')
      await this.mutate(
        this.api.draw(this.id),
        'Sorteio realizado! Avise a turma: cada pessoa já pode revelar seu amigo secreto com sua chave privada.',
      );
  }
  async logout(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    let failed = false;
    try {
      await firstValueFrom(this.api.logout(this.id));
    } catch {
      failed = true;
    } finally {
      this.credentials.clearAdmin(this.id);
      this.clearPrivate();
      this.group.set(null);
      this.participants.set([]);
      this.restrictions.set([]);
      await this.router.navigate(['/grupos', this.id, 'admin', 'entrar'], {
        state: { logoutFailed: failed },
      });
      this.busy.set(false);
    }
  }
  get dialogTitle(): string {
    const titles: Record<Exclude<Dialog, null>, string> = {
      edit: 'Editar encontro',
      add: 'Adicionar participante',
      remove: 'Remover participante?',
      rotate: 'Reemitir acesso privado?',
      'restriction-remove': 'Remover esta restrição?',
      draw: 'Vamos realizar o sorteio?',
      access: 'Acesso privado do participante',
    };
    return this.dialog() ? titles[this.dialog()!] : '';
  }
  ngOnDestroy(): void {
    clearInterval(this.expiryTimer);
    this.clearPrivate();
    this.group.set(null);
    this.participants.set([]);
    this.restrictions.set([]);
  }
}
