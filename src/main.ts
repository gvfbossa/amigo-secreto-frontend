import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent, appConfig).catch(() => {
  const root = document.querySelector('app-root');
  if (root)
    root.textContent =
      'Não foi possível iniciar a Operação Noel. Atualize a página para tentar novamente.';
});
