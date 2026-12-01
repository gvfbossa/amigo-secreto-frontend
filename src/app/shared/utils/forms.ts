import {
  AbstractControl,
  FormControl,
  FormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Group, GroupInput } from '../../core/models/api.models';
export const notBlank: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  typeof c.value === 'string' && c.value.trim() ? null : { blank: true };
export const passwordValidators = [Validators.required, Validators.pattern(/^[\x20-\x7E]{10,72}$/)];
export const moneyValidator: ValidatorFn = (c) =>
  /^\d{1,10}(,\d{1,2})?$/.test(String(c.value)) &&
  Number(String(c.value).replace(',', '.')) <= 9999999999.99
    ? null
    : { money: true };
export function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const futureDate: ValidatorFn = (c) =>
  /^\d{4}-\d{2}-\d{2}$/.test(String(c.value)) && c.value >= localToday() ? null : { date: true };
export function eventForm(group?: Group) {
  return new FormGroup({
    name: new FormControl(group?.name ?? '', {
      nonNullable: true,
      validators: [notBlank, Validators.maxLength(100)],
    }),
    organizerName: new FormControl(group?.organizerName ?? '', {
      nonNullable: true,
      validators: [notBlank, Validators.maxLength(100)],
    }),
    description: new FormControl(group?.description ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(2000)],
    }),
    eventDate: new FormControl(group?.eventDate ?? '', {
      nonNullable: true,
      validators: [Validators.required, futureDate],
    }),
    location: new FormControl(group?.location ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(250)],
    }),
    giftAmount: new FormControl(group ? group.giftAmount.toFixed(2).replace('.', ',') : '', {
      nonNullable: true,
      validators: [Validators.required, moneyValidator],
    }),
  });
}
export type EventForm = ReturnType<typeof eventForm>;
export function groupInput(form: EventForm): GroupInput {
  const v = form.getRawValue();
  return {
    ...v,
    description: v.description.trim() || null,
    location: v.location.trim() || null,
    giftAmount: Number(v.giftAmount.replace(',', '.')),
  };
}
export function participantForm() {
  return new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [notBlank, Validators.maxLength(100)],
    }),
    giftSuggestions: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(2000)],
    }),
  });
}
