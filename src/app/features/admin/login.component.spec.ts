import { TestBed, fakeAsync, tick, flushMicrotasks } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { LoginComponent } from './login.component';
import { ApiService } from '../../core/services/api.service';
import { CredentialsService } from '../../core/services/credentials.service';
describe('Login administrativo', () => {
  const id = '12345678-1234-4234-8234-123456789abc';
  let api: jasmine.SpyObj<ApiService>;
  beforeEach(() => {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['login']);
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), { provide: ApiService, useValue: api }],
    });
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
  });
  it('guarda sessão associada ao grupo e limpa a senha após sucesso', async () => {
    api.login.and.returnValue(
      of({ accessToken: 'A'.repeat(43), tokenType: 'Bearer', expiresAt: '2100-01-01T00:00:00Z' }),
    );
    const f = TestBed.createComponent(LoginComponent);
    f.componentInstance.form.setValue({ groupId: id, password: ' senha12345 ' });
    await f.componentInstance.submit();
    expect(api.login).toHaveBeenCalledWith(id, ' senha12345 ');
    expect(TestBed.inject(CredentialsService).adminToken(id)).toBe('A'.repeat(43));
    expect(f.componentInstance.form.controls.password.value).toBe('');
    f.destroy();
  });
  it('respeita Retry-After e bloqueia novas submissões durante a espera', fakeAsync(() => {
    api.login.and.returnValue(
      throwError(
        () =>
          new HttpErrorResponse({ status: 429, headers: new HttpHeaders({ 'Retry-After': '3' }) }),
      ),
    );
    const f = TestBed.createComponent(LoginComponent);
    f.componentInstance.form.setValue({ groupId: id, password: 'senha123456' });
    void f.componentInstance.submit();
    flushMicrotasks();
    expect(f.componentInstance.waitSeconds()).toBe(3);
    void f.componentInstance.submit();
    flushMicrotasks();
    expect(api.login).toHaveBeenCalledTimes(1);
    tick(3000);
    expect(f.componentInstance.waitSeconds()).toBe(0);
    f.destroy();
  }));
});
