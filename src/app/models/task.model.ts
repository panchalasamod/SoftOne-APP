export interface TaskDto {
  id: number;
  title: string;
  description?: string | null;
  priority: number;
  dueDate?: string | null;
  isCompleted: boolean;
  isReOpened: boolean;
  createdUserId?: number | null;
  updatedUserId?: number | null;
  isDeleted: boolean;
  rowVersion?: string | null;
  createdDate: string;
  updatedDate?: string | null;
}

export interface TaskAddRequest {
  title: string;
  description?: string | null;
  priority: number;
  dueDate: string;
  isCompleted: boolean;
  isReOpened?: boolean;
}

export interface TaskUpdateRequest extends TaskAddRequest {
  id: number;
  rowVersion: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  userId: number;
  username: string;
  success: boolean;
  message: string;
}
