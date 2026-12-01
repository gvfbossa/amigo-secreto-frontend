import { Component, Input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { participantForm } from '../utils/forms';
import { FieldErrorComponent } from './field-error.component';
@Component({
  selector: 'app-participant-fields',
  standalone: true,
  imports: [ReactiveFormsModule, FieldErrorComponent],
  template: ` <div [formGroup]="form" class="form-grid">
    <div class="field full">
      <label for="participant-name">Nome do participante <span>*</span></label
      ><input
        id="participant-name"
        formControlName="name"
        maxlength="100"
        autocomplete="name"
        placeholder="Como você quer aparecer no grupo?"
      /><app-field-error [control]="form.controls.name" />
    </div>
    <div class="field full">
      <label for="suggestions">Sugestões de presentes <small>opcional</small></label
      ><textarea
        id="suggestions"
        formControlName="giftSuggestions"
        maxlength="2000"
        rows="4"
        placeholder="Livros, chocolates, tamanho de camiseta… dê algumas pistas!"
      ></textarea
      ><small class="muted">O organizador e quem tirar você poderão ver estas sugestões.</small
      ><app-field-error [control]="form.controls.giftSuggestions" />
    </div>
  </div>`,
})
export class ParticipantFieldsComponent {
  @Input({ required: true }) form!: ReturnType<typeof participantForm>;
}
