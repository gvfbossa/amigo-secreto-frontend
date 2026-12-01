import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
describe('AppComponent', () => {
  it('inicia o outlet da aplicação standalone', () => {
    TestBed.configureTestingModule({ imports: [AppComponent], providers: [provideRouter([])] });
    expect(
      TestBed.createComponent(AppComponent).nativeElement.querySelector('router-outlet'),
    ).not.toBeNull();
  });
});
