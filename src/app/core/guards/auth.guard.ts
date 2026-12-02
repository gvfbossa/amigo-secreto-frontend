import { Injectable } from '@angular/core';
import {
  CanActivateChild,
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  Router,
  UrlTree,
} from '@angular/router';
import { AuthService } from '../services/auth.service';
import { safeReturnTo } from '../../shared/utils/navigation';
@Injectable({ providedIn: 'root' })
export class AuthGuard implements CanActivateChild {
  constructor(
    private auth: AuthService,
    private router: Router,
  ) {}
  async canActivateChild(
    _route: ActivatedRouteSnapshot,
    target: RouterStateSnapshot,
  ): Promise<boolean | UrlTree> {
    await this.auth.ensure();
    return this.auth.state.status() === 'anonymous'
      ? this.router.createUrlTree(['/entrar'], {
          queryParams: { returnTo: safeReturnTo(target.url) },
        })
      : true;
  }
}
