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
import { normalizePhone, optionalPhone, whatsappLink, individualMessage } from './whatsapp';
import { administrativeId, administrativeLink, individualLink, mapsLink } from './links';
import {
  captureInitialIndividualFragment,
  parseIndividualFragment,
  takeInitialIndividualEntry,
} from './individual-entry';
import { AdminHistoryService, ADMIN_HISTORY_KEY } from '../../core/services/admin-history.service';
import { WhatsAppShareComponent } from '../components/whatsapp-share.component';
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
describe('MEL — senha Unicode e login legado', () => {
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
describe('MEL — WhatsApp, links e remoção de fragmento', () => {
  it('normaliza Brasil, fixos e internacionais com código explícito', () => {
    for (const [value, expected] of [
      ['(11) 99999-9999', '5511999999999'],
      ['11 3333-4444', '551133334444'],
      ['+55 (11) 99999-9999', '5511999999999'],
      ['+1 (415) 555-2671', '14155552671'],
      ['0044 20 7946 0958', '442079460958'],
    ])
      expect(normalizePhone(value)).toBe(expected);
    for (const value of [
      '',
      'abc',
      '+55 11',
      '00000000000',
      '+0 123456789',
      '+1 123456789012345',
      '+55+11999999999',
    ])
      expect(normalizePhone(value)).toBeNull();
    expect(optionalPhone(new FormControl(''))).toBeNull();
    expect(optionalPhone(new FormControl('abc'))).not.toBeNull();
  });
  it('gera mensagem codificada e link secreto separado do convite e acesso administrativo', () => {
    const token = 'B'.repeat(43),
      origin = 'https://frontend.example';
    const link = individualLink(origin, token);
    expect(new URL(link).pathname).toBe('/meu-segredo');
    expect(new URL(link).hash).toBe('#' + token);
    expect(new URL(link).search).toBe('');
    const message = individualMessage('Família & amigos', link),
      wa = new URL(whatsappLink('5511999999999', message));
    expect(wa.origin).toBe('https://wa.me');
    expect(wa.pathname).toBe('/5511999999999');
    expect(wa.searchParams.get('text')).toBe(message);
    expect(message).toContain('Não compartilhar');
    expect(individualLink(origin)).toBe(origin + '/meu-segredo');
    const admin = new URL(administrativeLink(origin, id));
    expect(admin.pathname).toBe('/grupos/' + id + '/admin');
    expect(admin.hash + admin.search).toBe('');
    expect(administrativeId(admin.href, origin)).toBe(id);
    expect(administrativeId(id.toUpperCase(), origin)).toBe(id);
    expect(administrativeId('https://other.example/grupos/' + id + '/admin', origin)).toBeNull();
    expect(administrativeId('inválido', origin)).toBeNull();
  });
  it('consome uma única vez, remove fragmento e mantém âncoras da home', () => {
    const previous = window.location.href,
      token = 'C'.repeat(43);
    try {
      history.replaceState(null, '', '/meu-segredo#' + token);
      captureInitialIndividualFragment();
      expect(location.hash).toBe('');
      expect(takeInitialIndividualEntry()).toEqual({ token, invalid: false });
      expect(takeInitialIndividualEntry()).toBeNull();
      history.replaceState(null, '', '/#como-funciona');
      captureInitialIndividualFragment();
      expect(location.hash).toBe('#como-funciona');
      expect(takeInitialIndividualEntry()).toBeNull();
    } finally {
      history.replaceState(null, '', previous);
      takeInitialIndividualEntry();
    }
    expect(parseIndividualFragment('key=' + token)).toEqual({ token, invalid: false });
    for (const invalid of ['curta', '%ZZ', 'A'.repeat(44), 'key=<script>'])
      expect(parseIndividualFragment(invalid)).toEqual({ token: null, invalid: true });
  });
  it('WhatsApp pede telefone quando ausente e só abre por ação explícita', () => {
    TestBed.configureTestingModule({
      imports: [WhatsAppShareComponent],
      providers: [provideRouter([])],
    });
    const open = spyOn(window, 'open').and.returnValue(null);
    const f = TestBed.createComponent(WhatsAppShareComponent);
    f.componentRef.setInput('message', 'Mensagem de teste');
    f.detectChanges();
    expect(open).not.toHaveBeenCalled();
    f.componentInstance.start();
    expect(f.componentInstance.editing()).toBeTrue();
    f.componentInstance.open();
    expect(open).not.toHaveBeenCalled();
    f.componentInstance.number.setValue('+44 20 7946 0958');
    f.componentInstance.open();
    expect(open).toHaveBeenCalledWith(
      'https://wa.me/442079460958?text=Mensagem%20de%20teste',
      '_blank',
      'noopener,noreferrer',
    );
    expect(f.componentInstance.feedback()).not.toContain('enviada');
    f.destroy();
  });
});
describe('MEL — histórico administrativo estritamente local', () => {
  beforeEach(() => localStorage.removeItem(ADMIN_HISTORY_KEY));
  afterEach(() => localStorage.removeItem(ADMIN_HISTORY_KEY));
  it('começa vazio, deduplica UUID e atualiza nome guardando apenas metadados', () => {
    const history = new AdminHistoryService();
    expect(history.groups()).toEqual([]);
    history.remember({ id, name: 'Primeiro' });
    history.remember({ id: id.toUpperCase(), name: 'Atualizado' });
    expect(history.groups()).toEqual([{ id, name: 'Atualizado' }]);
    expect(JSON.parse(localStorage.getItem(ADMIN_HISTORY_KEY)!)).toEqual([
      { id, name: 'Atualizado' },
    ]);
    const reload = new AdminHistoryService();
    expect(reload.groups()).toEqual(history.groups());
    history.forget(id);
    expect(history.groups()).toEqual([]);
  });
  it('filtra corrupção e nunca mantém tokens/senhas de entradas adulteradas', () => {
    localStorage.setItem(
      ADMIN_HISTORY_KEY,
      JSON.stringify([
        { id, name: 'Natal', token: 'segredo', password: 'senha' },
        null,
        { id: 'ruim', name: 'Inválido' },
        { id, name: 'Duplicado' },
      ]),
    );
    const h = new AdminHistoryService();
    expect(h.groups()).toEqual([{ id, name: 'Natal' }]);
    expect(localStorage.getItem(ADMIN_HISTORY_KEY)).toBe(JSON.stringify([{ id, name: 'Natal' }]));
    localStorage.setItem(ADMIN_HISTORY_KEY, '{inválido');
    const corrupted = new AdminHistoryService();
    expect(corrupted.groups()).toEqual([]);
    expect(corrupted.warning()).not.toBe('');
  });
  it('indisponibilidade de leitura/escrita não impede uso em memória', () => {
    spyOn(Storage.prototype, 'getItem').and.throwError('indisponível');
    const h = new AdminHistoryService();
    expect(h.groups()).toEqual([]);
    spyOn(Storage.prototype, 'setItem').and.throwError('sem espaço');
    h.remember({ id, name: 'Natal' });
    expect(h.groups()).toEqual([{ id, name: 'Natal' }]);
    expect(h.warning()).not.toBe('');
    h.forget(id);
    expect(h.groups()).toEqual([]);
  });
});
