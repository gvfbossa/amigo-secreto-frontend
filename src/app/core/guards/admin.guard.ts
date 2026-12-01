import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, UrlTree } from '@angular/router';
import { CredentialsService } from '../services/credentials.service';
@Injectable({ providedIn: 'root' })
export class AdminGuard implements CanActivate {
  constructor(
    private credentials: CredentialsService,
    private router: Router,
  ) {}
  canActivate(route: ActivatedRouteSnapshot): boolean | UrlTree {
    const id = route.paramMap.get('groupId') ?? '';
    return this.credentials.adminToken(id)
      ? true
      : this.router.createUrlTree(['/grupos', id, 'admin', 'entrar']);
  }
}
