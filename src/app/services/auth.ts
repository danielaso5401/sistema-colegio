import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  login(username: string, password: string): boolean {
    // 🔥 simulación (luego lo conectas a backend)
    if (username === 'admin' && password === 'admin') {
      localStorage.setItem('token', 'true');
      return true;
    }
    return false;
  }

  logout() {
    localStorage.removeItem('token');
  }

  isLogged(): boolean {
    return !!localStorage.getItem('token');
  }
  
}