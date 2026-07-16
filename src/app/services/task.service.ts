import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { TaskAddRequest, TaskDto, TaskUpdateRequest } from '../models/task.model';

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/tasks`;

  getAll(options?: {
    search?: string;
    isCompleted?: boolean | null;
    sortBy?: string;
    sortDescending?: boolean;
  }): Observable<TaskDto[]> {
    let params = new HttpParams();
    if (options?.search) {
      params = params.set('search', options.search);
    }
    if (options?.isCompleted === true || options?.isCompleted === false) {
      params = params.set('isCompleted', String(options.isCompleted));
    }
    if (options?.sortBy) {
      params = params.set('sortBy', options.sortBy);
    }
    if (options?.sortDescending) {
      params = params.set('sortDescending', 'true');
    }

    return this.http.get<TaskDto[]>(this.baseUrl, { params });
  }

  getById(id: number): Observable<TaskDto> {
    return this.http.get<TaskDto>(`${this.baseUrl}/${id}`);
  }

  create(request: TaskAddRequest): Observable<TaskDto> {
    return this.http.post<TaskDto>(this.baseUrl, request);
  }

  update(id: number, request: TaskUpdateRequest): Observable<TaskDto> {
    return this.http.put<TaskDto>(`${this.baseUrl}/${id}`, request);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  markComplete(id: number, isCompleted = true): Observable<TaskDto> {
    return this.http.patch<TaskDto>(`${this.baseUrl}/${id}/complete`, null, {
      params: { isCompleted: String(isCompleted) }
    });
  }
}
