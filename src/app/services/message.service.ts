import { Injectable, signal } from '@angular/core';

export type MessageType = 'success' | 'error' | 'info';

export interface AppMessage {
  text: string;
  type: MessageType;
}

@Injectable({ providedIn: 'root' })
export class MessageService {
  readonly message = signal<AppMessage | null>(null);

  show(text: string, type: MessageType = 'info'): void {
    this.message.set({ text, type });
    window.setTimeout(() => this.clear(), 4000);
  }

  success(text: string): void {
    this.show(text, 'success');
  }

  error(text: string): void {
    this.show(text, 'error');
  }

  clear(): void {
    this.message.set(null);
  }
}
