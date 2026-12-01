import { Component, Input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { EventForm, localToday } from '../utils/forms';
import { FieldErrorComponent } from './field-error.component';
@Component({
  selector: 'app-event-fields',
  standalone: true,
  imports: [ReactiveFormsModule, FieldErrorComponent],
  template: ` <div [formGroup]="form" class="form-grid">
    <div class="field">
      <label for="event-name">Nome do grupo <span>*</span></label
      ><input
        id="event-name"
        formControlName="name"
        maxlength="100"
        placeholder="Ex.: Natal em família"
        autocomplete="off"
        aria-describedby="event-name-error"
        [attr.aria-invalid]="form.controls.name.touched && form.controls.name.invalid"
      /><app-field-error id="event-name-error" [control]="form.controls.name" />
    </div>
    <div class="field">
      <label for="organizer">Seu nome como organizador <span>*</span></label
      ><input
        id="organizer"
        formControlName="organizerName"
        maxlength="100"
        placeholder="Como podemos chamar você?"
        autocomplete="name"
      /><app-field-error [control]="form.controls.organizerName" />
    </div>
    <div class="field full">
      <label for="description">Uma mensagem para o grupo <small>opcional</small></label
      ><textarea
        id="description"
        formControlName="description"
        maxlength="2000"
        rows="3"
        placeholder="Conte um pouco sobre o encontro…"
      ></textarea
      ><app-field-error [control]="form.controls.description" />
    </div>
    <div class="field">
      <label for="event-date">Data do encontro <span>*</span></label
      ><input
        id="event-date"
        type="date"
        formControlName="eventDate"
        [min]="today"
      /><app-field-error [control]="form.controls.eventDate" />
    </div>
    <div class="field">
      <label for="gift-amount">Valor do presente (R$) <span>*</span></label
      ><input
        id="gift-amount"
        inputmode="decimal"
        formControlName="giftAmount"
        placeholder="100,00"
        maxlength="13"
      /><app-field-error [control]="form.controls.giftAmount" />
    </div>
    <div class="field full">
      <label for="event-location">Local do encontro <small>opcional</small></label
      ><input
        id="event-location"
        formControlName="location"
        maxlength="250"
        placeholder="Onde a magia vai acontecer?"
      /><app-field-error [control]="form.controls.location" />
    </div>
  </div>`,
})
export class EventFieldsComponent {
  @Input({ required: true }) form!: EventForm;
  readonly today = localToday();
}
