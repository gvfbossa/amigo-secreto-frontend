import { Routes } from '@angular/router';
import { ShellComponent } from './layouts/shell.component';
import { AdminGuard } from './core/guards/admin.guard';
import { PRODUCT } from './core/config/product';
const title = (page: string): string => `${page} · ${PRODUCT.name}`;
export const routes: Routes = [
  {
    path: '',
    component: ShellComponent,
    children: [
      {
        path: '',
        title: title('Uma tradição, mil surpresas'),
        loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'criar-grupo',
        title: title('Criar grupo'),
        loadComponent: () =>
          import('./features/group/create-group.component').then((m) => m.CreateGroupComponent),
      },
      {
        path: 'meus-grupos',
        title: title('Administrar meus grupos'),
        loadComponent: () =>
          import('./features/admin/groups.component').then((m) => m.AdminGroupsComponent),
      },
      {
        path: 'organizador',
        title: title('Área do organizador'),
        loadComponent: () =>
          import('./features/admin/login.component').then((m) => m.LoginComponent),
      },
      {
        path: 'grupos/:groupId/admin/entrar',
        title: title('Entrar no grupo'),
        loadComponent: () =>
          import('./features/admin/login.component').then((m) => m.LoginComponent),
      },
      {
        path: 'grupos/:groupId/admin',
        title: title('Painel do organizador'),
        canActivate: [AdminGuard],
        loadComponent: () =>
          import('./features/admin/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'grupos/:groupId',
        title: title('Convite especial'),
        loadComponent: () =>
          import('./features/participant/join.component').then((m) => m.JoinComponent),
      },
      {
        path: 'meu-segredo',
        title: title('Meu segredo'),
        loadComponent: () =>
          import('./features/result/result.component').then((m) => m.ResultComponent),
      },
      {
        path: '**',
        title: title('Página não encontrada'),
        loadComponent: () =>
          import('./shared/components/not-found.component').then((m) => m.NotFoundComponent),
      },
    ],
  },
];
