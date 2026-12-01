import { Component } from '@angular/core';
@Component({
  selector: 'app-loading',
  standalone: true,
  template:
    '<div class="loading" role="status"><span class="spinner"></span><span>Preparando a magia…</span></div>',
})
export class LoadingComponent {}
