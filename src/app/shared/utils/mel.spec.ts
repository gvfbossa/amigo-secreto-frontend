import { FormControl } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  eventForm,
  groupInput,
  moneyValue,
  moneyValidator,
  loginPasswordValidators,
  passwordValidators,
} from './forms';
import { formatGiftRange } from '../pipes/gift-range.pipe';
import { passwordRequirements, wellFormedUnicode } from './password';
import { mapsLink } from './links';
import { EventDetailsComponent } from '../components/event-details.component';
import { Group } from '../../core/models/api.models';
const id = '12345678-1234-4234-8234-123456789abc';
const group: Group = {
  id,
  name: 'Natal',
  organizerName: 'Ana',
  description: null,
  eventDate: '2100-12-25',
  location: null,
  address: null,
  minGiftAmount: null,
  maxGiftAmount: null,
  status: 'OPEN',
  participantCount: 0,
  createdAt: '2026-12-02T12:00:00Z',
  drawnAt: null,
};
const plain = (value: string) => value.replace(/\u00a0/g, ' ');
describe('MEL — valores e endereço', () => {
  for (const [min, max, label] of [
    [null, null, 'Valor não definido'],
    [50, null, 'A partir de R$ 50,00'],
    [null, 100, 'Até R$ 100,00'],
    [50, 100, 'De R$ 50,00 a R$ 100,00'],
    [50, 50, 'R$ 50,00'],
  ] as const) {
    it('formata e aceita a combinação ' + label, () => {
      expect(plain(formatGiftRange(min, max))).toBe(label);
      const f = eventForm({ ...group, minGiftAmount: min, maxGiftAmount: max });
      expect(f.valid).toBeTrue();
      expect(groupInput(f).minGiftAmount).toBe(min);
      expect(groupInput(f).maxGiftAmount).toBe(max);
    });
  }
  it('não converte vazio em zero, não arredonda e rejeita limite invertido', () => {
    expect(moneyValue('   ')).toBeNull();
    expect(moneyValue('9999999999,99')).toBe(9999999999.99);
    expect(moneyValue('1.50')).toBe(1.5);
    for (const invalid of ['0', '-1', '0,001', '1,000', 'NaN', '10000000000,00', '1.000,00']) {
      expect(moneyValidator(new FormControl(invalid))).not.toBeNull();
      expect(() => moneyValue(invalid)).toThrow();
    }
    const form = eventForm(group);
    form.patchValue({ minGiftAmount: '100', maxGiftAmount: '50' });
    expect(form.hasError('giftRange')).toBeTrue();
    form.controls.maxGiftAmount.setValue('100');
    expect(form.valid).toBeTrue();
  });
  it('preserva opcionais no PUT, texto UTF-16 e independência do local/endereço', () => {
    const form = eventForm({
      ...group,
      address: 'Rua da festa, 10',
      location: 'Salão',
      minGiftAmount: 50,
      maxGiftAmount: 100,
    });
    form.controls.name.setValue('Novo nome');
    expect(groupInput(form)).toEqual({
      ...groupInput(
        eventForm({
          ...group,
          address: 'Rua da festa, 10',
          location: 'Salão',
          minGiftAmount: 50,
          maxGiftAmount: 100,
        }),
      ),
      name: 'Novo nome',
    });
    form.controls.address.setValue('😀'.repeat(500));
    expect(form.controls.address.valid).toBeTrue();
    form.controls.address.setValue('😀'.repeat(501));
    expect(form.controls.address.invalid).toBeTrue();
    form.controls.address.setValue('');
    expect(groupInput(form).address).toBeNull();
    expect(groupInput(form).location).toBe('Salão');
    expect(Object.keys(groupInput(form))).not.toContain('giftAmount');
  });
  it('gera Maps somente quando existe endereço, codificando todos os caracteres', () => {
    TestBed.configureTestingModule({ imports: [EventDetailsComponent] });
    const f = TestBed.createComponent(EventDetailsComponent);
    f.componentRef.setInput('group', group);
    f.detectChanges();
    expect(f.nativeElement.querySelector('a')).toBeNull();
    const address = 'Rua São João, 10 & bloco #B / São Paulo';
    f.componentRef.setInput('group', { ...group, address });
    f.detectChanges();
    const link = f.nativeElement.querySelector('a') as HTMLAnchorElement;
    expect(link.href).toBe(mapsLink(address));
    expect(new URL(link.href).searchParams.get('query')).toBe(address);
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
    expect(link.rel).toContain('noreferrer');
  });
});
describe('MEL — senha Unicode e formato do login', () => {
  it('aceita cada combinação válida sem aparar/normalizar e respeita 72 bytes', () => {
    for (const value of [
      'Aa1!abcd',
      'Áé1!abcd',
      'Aa1!' + 'a'.repeat(68),
      'Aa1!' + 'é'.repeat(34),
      'Aa1!' + 'a'.repeat(64) + '😀',
      ' Aa1!abcd ',
    ]) {
      const c = new FormControl(value, passwordValidators);
      expect(c.valid)
        .withContext(value.length + ' unidades')
        .toBeTrue();
      expect(c.value).toBe(value);
    }
  });
  it('recusa cada requisito ausente, Unicode malformado e oito unidades que são sete pontos de código', () => {
    for (const value of [
      'Ab1!abc',
      'abcde1!x',
      'ABCDE1!X',
      'Abcdef!x',
      'Abcdef12',
      'Abcde12 ',
      'Aa1!' + 'é'.repeat(35),
      'Aa1!' + 'a'.repeat(69),
      'Aa1!😀bc',
      'Aa1!\ud800abcd',
      'Aa1!abcd\udc00',
      'Abcdefg1\u0301',
    ])
      expect(new FormControl(value, passwordValidators).invalid).toBeTrue();
    expect(wellFormedUnicode('😀')).toBeTrue();
    expect(wellFormedUnicode('\ud800')).toBeFalse();
    expect(passwordRequirements('Aa1!abcd').every((rule) => rule.met)).toBeTrue();
  });
  it('não exige complexidade ou mínimo novo no login', () => {
    for (const value of ['segredofraco', 'AAAAAAAAAA', '1234567890', '          ', 'Aa1!abcd'])
      expect(new FormControl(value, loginPasswordValidators).valid).toBeTrue();
    for (const value of ['', 'é'.repeat(37), '\ud800'])
      expect(new FormControl(value, loginPasswordValidators).invalid).toBeTrue();
  });
});
