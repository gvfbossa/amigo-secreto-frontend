import { Routes } from '@angular/router';
import { ShellComponent } from './layouts/shell.component';
import { AuthGuard } from './core/guards/auth.guard';
import { AuthenticatedComponent } from './layouts/authenticated.component';
import { PRODUCT } from './core/config/product';
const title = (page: string) => `${page} · ${PRODUCT.name}`;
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
        path: 'entrar',
        title: title('Entrar'),
        loadComponent: () => import('./features/auth/auth.component').then((m) => m.AuthComponent),
      },
      {
        path: 'cadastro',
        title: title('Criar conta'),
        data: { register: true },
        loadComponent: () => import('./features/auth/auth.component').then((m) => m.AuthComponent),
      },
      {
        path: 'grupos/:groupId',
        title: title('Convite especial'),
        loadComponent: () =>
          import('./features/participant/join.component').then((m) => m.JoinComponent),
      },
      {
        path: '',
        component: AuthenticatedComponent,
        canActivateChild: [AuthGuard],
        children: [
          {
            path: 'criar-grupo',
            title: title('Criar grupo'),
            loadComponent: () =>
              import('./features/group/create-group.component').then((m) => m.CreateGroupComponent),
          },
          {
            path: 'meus-grupos',
            title: title('Meus grupos'),
            loadComponent: () =>
              import('./features/admin/groups.component').then((m) => m.MyGroupsComponent),
          },
          {
            path: 'grupos/:groupId/admin',
            title: title('Painel do organizador'),
            loadComponent: () =>
              import('./features/admin/dashboard.component').then((m) => m.DashboardComponent),
          },
          {
            path: 'grupos/:groupId/resultado',
            title: title('Meu amigo secreto'),
            loadComponent: () =>
              import('./features/result/result.component').then((m) => m.ResultComponent),
          },
        ],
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
