import { ButtonComponent } from '../../shared/components/button.component';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../shared/components/icon.component';
import { PRODUCT } from '../../core/config/product';
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [ButtonComponent, RouterLink, IconComponent],
  templateUrl: './home.component.html',
})
export class HomeComponent {
  readonly product = PRODUCT;
}
