import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class CourseService {

  private http = inject(HttpClient);

  private api = `${environment.apiUrl}/academic/courses/`;
  private api_list = `${environment.apiUrl}/academic/course-list/`;

  getAll(): Observable<any> {
    return this.http.get(this.api_list);
  }

  getById(id: number): Observable<any> {
    return this.http.get(`${this.api_list}${id}/`);
  }

  create(course: any): Observable<any> {
    return this.http.post(this.api, course);
  }

  update(id: number, course: any): Observable<any> {
    return this.http.put(`${this.api}${id}/`, course);
  }

  delete(id: number): Observable<any> {
    return this.http.delete(`${this.api}${id}/`);
  }
}