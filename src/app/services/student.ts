import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class StudentService {

  private http = inject(HttpClient);

  private api = `${environment.apiUrl}/academic/students/`;
  private apiView = `${environment.apiUrl}/academic/student-list/`;

  getAll(): Observable<any> {
    return this.http.get(this.api);
  }

  getById(id: number): Observable<any> {
    return this.http.get(`${this.api}${id}/`);
  }

  create(student: any): Observable<any> {
    return this.http.post(this.api, student);
  }

  update(id: number, student: any): Observable<any> {
    return this.http.put(`${this.api}${id}/`, student);
  }

  delete(id: number): Observable<any> {
    return this.http.delete(`${this.api}${id}/`);
  }

  getAllView(): Observable<any> {
    return this.http.get(this.apiView);
  }
  getByIdView(id: number): Observable<any> {
    return this.http.get(`${this.apiView}${id}/`);
  }

}