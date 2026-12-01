import { ButtonComponent } from './button.component';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from './icon.component';
@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [ButtonComponent, RouterLink, IconComponent],
  template: `<section class="container page-section error-page">
    <span class="round-icon"><app-icon name="gift" [size]="38" /></span
    ><span class="eyebrow">Parece que este segredo mudou de lugar</span>
    <h1>Página não encontrada</h1>
    <p>Confira o endereço recebido ou volte ao início para uma nova missão.</p>
    <a appButton class="btn btn-primary" routerLink="/">Voltar ao início</a>
  </section>`,
})
export class NotFoundComponent {}
