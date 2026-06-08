import { Routes } from '@angular/router';
import { Login } from './auth/login/login';
import { Navbar } from './layout/navbar/navbar';
import { authGuard } from './guards/auth-guard';

export const routes: Routes = [
  { path: 'login', component: Login },

  {
    path: 'app',
    component: Navbar,
    canActivate: [authGuard]
  },

  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'recuperar', redirectTo:'app'}
];