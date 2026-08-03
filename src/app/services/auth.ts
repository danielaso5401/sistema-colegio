import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { LoginRequest, LoginResponse } from '../models/login.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private api =  environment.apiUrl + '/security';

  constructor(
    private http: HttpClient
  ) { }

  login(data: LoginRequest): Observable<LoginResponse> {

    return this.http.post<LoginResponse>(
      `${this.api}/login/`,
      data
    ).pipe(

      tap(response => {

        localStorage.setItem(
          'access_token',
          response.data.access
        );

        localStorage.setItem(
          'refresh_token',
          response.data.refresh
        );

        localStorage.setItem(
          'user',
          JSON.stringify(response.data.user)
        );

      })

    );

  }

  logout(){
    localStorage.clear();
  }

  isLogged():boolean{

    return !!localStorage.getItem('access_token');

  }

  getToken(){

    return localStorage.getItem('access_token');

  }

  getUser(){

    return JSON.parse(localStorage.getItem('user')!);

  }

}