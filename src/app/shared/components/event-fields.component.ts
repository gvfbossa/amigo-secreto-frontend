import { Component, Input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { formatGiftRange } from '../pipes/gift-range.pipe';
import { moneyValue } from '../utils/forms';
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
      <label for="gift-min">Valor mínimo do presente (R$) <small>opcional</small></label>
      <input
        id="gift-min"
        inputmode="decimal"
        formControlName="minGiftAmount"
        placeholder="50,00"
      />
      <app-field-error [control]="form.controls.minGiftAmount" />
    </div>
    <div class="field">
      <label for="gift-max">Valor máximo do presente (R$) <small>opcional</small></label>
      <input
        id="gift-max"
        inputmode="decimal"
        formControlName="maxGiftAmount"
        placeholder="100,00"
        aria-describedby="gift-range-error"
      />
      <app-field-error [control]="form.controls.maxGiftAmount" />
      @if (
        form.hasError('giftRange') &&
        (form.controls.minGiftAmount.touched || form.controls.maxGiftAmount.touched)
      ) {
        <small id="gift-range-error" class="field-error" role="alert"
          >O valor máximo não pode ser inferior ao mínimo.</small
        >
      }
    </div>
    <p class="field full small muted" aria-live="polite">{{ rangeLabel }}</p>
    <div class="field full">
      <label for="event-location">Local do encontro <small>opcional</small></label
      ><input
        id="event-location"
        formControlName="location"
        maxlength="250"
        placeholder="Onde a magia vai acontecer?"
      /><app-field-error [control]="form.controls.location" />
    </div>
    <div class="field full">
      <label for="event-address">Endereço completo <small>opcional</small></label>
      <textarea
        id="event-address"
        formControlName="address"
        rows="3"
        maxlength="1000"
        aria-describedby="address-privacy"
        placeholder="Rua, número, complemento e referências, como preferir"
      ></textarea>
      <small id="address-privacy" class="muted"
        >O endereço ficará disponível para quem possuir o link de acesso ao grupo.</small
      >
      <app-field-error [control]="form.controls.address" />
    </div>
  </div>`,
})
export class EventFieldsComponent {
  @Input({ required: true }) form!: EventForm;
  readonly today = localToday();
  get rangeLabel(): string {
    if (
      this.form.hasError('giftRange') ||
      this.form.controls.minGiftAmount.invalid ||
      this.form.controls.maxGiftAmount.invalid
    )
      return 'Confira os valores informados.';
    return formatGiftRange(
      moneyValue(this.form.controls.minGiftAmount.value),
      moneyValue(this.form.controls.maxGiftAmount.value),
    );
  }
}
