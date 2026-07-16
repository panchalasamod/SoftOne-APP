import { DatePipe } from '@angular/common';
import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TaskAddRequest, TaskDto, TaskUpdateRequest } from '../../models/task.model';
import { AuthService } from '../../services/auth.service';
import { MessageService } from '../../services/message.service';
import { TaskService } from '../../services/task.service';

@Component({
  selector: 'app-tasks',
  imports: [FormsModule, DatePipe],
  templateUrl: './tasks.html',
  styleUrl: './tasks.css'
})
export class Tasks implements OnInit, AfterViewInit, OnDestroy {
  private readonly taskService = inject(TaskService);
  private readonly auth = inject(AuthService);
  private readonly messages = inject(MessageService);

  @ViewChild('listPanel') listPanel?: ElementRef<HTMLElement>;
  @ViewChild('formPanel') formPanel?: ElementRef<HTMLElement>;

  private formPanelObserver?: ResizeObserver;
  private scrollListener?: () => void;

  readonly tasks = signal<TaskDto[]>([]);
  readonly loading = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly loadingEdit = signal(false);
  readonly taskToDelete = signal<TaskDto | null>(null);
  readonly deleting = signal(false);
  readonly taskToReopen = signal<TaskDto | null>(null);
  readonly reopening = signal(false);
  readonly formFlip = signal(false);
  readonly expandedDescriptions = signal<Set<number>>(new Set());
  readonly formPanelFloating = signal(false);
  readonly formPanelHeight = signal(0);

  readonly openCount = computed(
    () => this.tasks().filter((t) => !t.isCompleted && !t.isReOpened).length
  );
  readonly reopenedCount = computed(
    () => this.tasks().filter((t) => !t.isCompleted && t.isReOpened).length
  );
  readonly completedCount = computed(() => this.tasks().filter((t) => t.isCompleted).length);
  readonly totalCount = computed(() => this.tasks().length);

  search = '';
  statusFilter: 'all' | 'open' | 'completed' = 'all';
  sortBy = 'id';
  sortDescending = false;

  form: TaskAddRequest & { id?: number; rowVersion?: string } = this.emptyForm();

  ngOnInit(): void {
    this.loadTasks();
  }

  ngAfterViewInit(): void {
    this.syncFormPanelHeight();
    this.updateFormPanelFloat();

    const formElement = this.formPanel?.nativeElement;
    if (formElement) {
      this.formPanelObserver = new ResizeObserver(() => {
        this.syncFormPanelHeight();
        this.updateFormPanelFloat();
      });
      this.formPanelObserver.observe(formElement);
    }

    this.scrollListener = () => this.updateFormPanelFloat();
    window.addEventListener('scroll', this.scrollListener, { passive: true });
    window.addEventListener('resize', this.scrollListener, { passive: true });
  }

  ngOnDestroy(): void {
    this.formPanelObserver?.disconnect();
    if (this.scrollListener) {
      window.removeEventListener('scroll', this.scrollListener);
      window.removeEventListener('resize', this.scrollListener);
    }
  }

  get username(): string | null {
    return this.auth.username();
  }

  get minDueDate(): string {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  loadTasks(): void {
    this.loading.set(true);
    const isCompleted =
      this.statusFilter === 'all' ? null : this.statusFilter === 'completed';

    this.taskService
      .getAll({
        search: this.search.trim() || undefined,
        isCompleted,
        sortBy: this.sortBy,
        sortDescending: this.sortDescending
      })
      .subscribe({
        next: (items) => {
          this.tasks.set(items);
          this.loading.set(false);
          requestAnimationFrame(() => this.updateFormPanelFloat());
        },
        error: (err) => {
          this.loading.set(false);
          this.messages.error(this.readError(err, 'Failed to load tasks.'));
        }
      });
  }

  editTask(task: TaskDto): void {
    if (task.isCompleted) {
      return;
    }

    this.loadingEdit.set(true);
    this.taskService.getById(task.id).subscribe({
      next: (fresh) => {

        this.loadingEdit.set(false);
        if (fresh.isCompleted) {
          this.messages.error('Completed tasks cannot be edited.');
          this.loadTasks();
          return;
        }
        this.bindTaskToForm(fresh);
      },
      error: (err) => {
        this.loadingEdit.set(false);
        this.messages.error(this.readError(err, 'Failed to load task details.'));
      }
    });
  }

  statusLabel(task: TaskDto): string {
    if (task.isCompleted) {
      return 'Completed';
    }
    return task.isReOpened ? 'Reopened' : 'Open';
  }

  daysLeftLabel(task: TaskDto): string | null {
    const daysLeft = this.daysLeftForTask(task);
    if (daysLeft === null) {
      return null;
    }

    if (daysLeft === 0) {
      return 'Due today';
    }

    return daysLeft === 1 ? '1 day left' : `${daysLeft} days left`;
  }

  daysLeftUrgent(task: TaskDto): boolean {
    const daysLeft = this.daysLeftForTask(task);
    return daysLeft !== null && daysLeft < 3;
  }

  isHighPriority(task: TaskDto): boolean {
    return !task.isCompleted && task.priority >= 4;
  }

  isHighPriorityFlash(task: TaskDto): boolean {
    return this.isHighPriority(task) && this.isDueWithinTenDays(task);
  }

  descriptionText(task: TaskDto): string {
    return task.description?.trim() || 'No description';
  }

  isLongDescription(task: TaskDto): boolean {
    return this.descriptionWordCount(task.description) > 30;
  }

  isDescriptionExpanded(taskId: number): boolean {
    return this.expandedDescriptions().has(taskId);
  }

  descriptionPreview(task: TaskDto): string {
    const words = this.descriptionText(task).split(/\s+/);
    return `${words.slice(0, 30).join(' ')}...`;
  }

  toggleDescription(task: TaskDto, event: Event): void {
    event.stopPropagation();
    event.preventDefault();

    const next = new Set(this.expandedDescriptions());
    if (next.has(task.id)) {
      next.delete(task.id);
    } else {
      next.add(task.id);
    }
    this.expandedDescriptions.set(next);
  }

  startNewTask(): void {
    this.resetForm();
  }

  /** Card click also loads fresh details so RowVersion stays current. */
  selectTask(task: TaskDto): void {
    if (task.isCompleted) {
      return;
    }
    this.editTask(task);
  }

  resetForm(): void {
    const wasEditing = this.editingId() !== null;
    this.editingId.set(null);
    this.form = this.emptyForm();
    if (wasEditing) {
      this.triggerFormFlip();
    }
  }

  save(): void {
    if (!this.form.title.trim()) {
      this.messages.error('Title is required.');
      return;
    }

    if (!this.form.dueDate) {
      this.messages.error('Due date is required.');
      return;
    }

    if (this.form.dueDate < this.minDueDate) {
      this.messages.error('Due date cannot be in the past.');
      return;
    }

    const editingId = this.editingId();
    if (editingId) {
      const request: TaskUpdateRequest = {
        id: editingId,
        title: this.form.title.trim(),
        description: this.form.description || null,
        priority: Number(this.form.priority),
        dueDate: this.form.dueDate,
        isCompleted: this.form.isCompleted,
        isReOpened: this.form.isCompleted ? false : !!this.form.isReOpened,
        rowVersion: this.form.rowVersion || ''
      };

      this.taskService.update(editingId, request).subscribe({
        next: () => {
          this.messages.success('Task updated.');
          this.resetForm();
          this.loadTasks();
        },
        error: (err) => {
         
          const status = (err as { status?: number })?.status;
          if (status === 409) {
            this.messages.error('Task has already updated from another user');
            // Refresh form with latest server data so user can retry
            this.taskService.getById(editingId).subscribe({
              next: (fresh) => this.bindTaskToForm(fresh),
              error: () => this.loadTasks()
            });
            return;
          }
          this.messages.error(this.readError(err, 'Failed to update task.'));
        }
      });
      return;
    }

    const createRequest: TaskAddRequest = {
      title: this.form.title.trim(),
      description: this.form.description || null,
      priority: Number(this.form.priority),
      dueDate: this.form.dueDate,
      isCompleted: this.form.isCompleted,
      isReOpened: false
    };

    this.taskService.create(createRequest).subscribe({
      next: () => {
        this.messages.success('Task created.');
        this.resetForm();
        this.loadTasks();
      },
      error: (err) => this.messages.error(this.readError(err, 'Failed to create task.'))
    });
  }

  toggleComplete(task: TaskDto): void {
    if (task.isCompleted) {
      this.taskToReopen.set(task);
      return;
    }

    this.setTaskCompleted(task, true);
  }

  cancelReopen(): void {
    if (this.reopening()) {
      return;
    }
    this.taskToReopen.set(null);
  }

  confirmReopen(): void {
    const task = this.taskToReopen();
    if (!task || this.reopening()) {
      return;
    }

    this.reopening.set(true);
    this.setTaskCompleted(task, false, {
      onSuccess: () => {
        this.reopening.set(false);
        this.taskToReopen.set(null);
      },
      onError: () => {
        this.reopening.set(false);
      }
    });
  }

  private setTaskCompleted(
    task: TaskDto,
    willComplete: boolean,
    callbacks?: { onSuccess?: () => void; onError?: () => void }
  ): void {
    this.taskService.markComplete(task.id, willComplete).subscribe({
      next: (updated) => {
        this.tasks.update((list) =>
          list.map((t) => (t.id === updated.id ? { ...t, ...updated } : t))
        );
        if (willComplete) {
          if (this.editingId() === task.id) {
            this.resetForm();
          }
          this.messages.success('Task completed.');
        } else {
          this.messages.success('Task reopened.');
        }
        this.loadTasks();
        callbacks?.onSuccess?.();
      },
      error: (err) => {
        this.messages.error(this.readError(err, 'Failed to update status.'));
        callbacks?.onError?.();
      }
    });
  }

  deleteTask(task: TaskDto): void {
    if (task.isCompleted) {
      return;
    }
    this.taskToDelete.set(task);
  }

  cancelDelete(): void {
    if (this.deleting()) {
      return;
    }
    this.taskToDelete.set(null);
  }

  confirmDelete(): void {
    const task = this.taskToDelete();
    if (!task || this.deleting()) {
      return;
    }

    this.deleting.set(true);
    this.taskService.delete(task.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.taskToDelete.set(null);
        this.messages.success('Task deleted.');
        if (this.editingId() === task.id) {
          this.resetForm();
        }
        this.loadTasks();
      },
      error: (err) => {
        this.deleting.set(false);
        this.messages.error(this.readError(err, 'Failed to delete task.'));
      }
    });
  }

  logout(): void {
    this.auth.logout();
  }

  private bindTaskToForm(task: TaskDto): void {
    const modeChanged = this.editingId() !== task.id;
    this.editingId.set(task.id);
    this.form = {
      id: task.id,
      title: task.title,
      description: task.description ?? '',
      priority: task.priority,
      dueDate: task.dueDate ? task.dueDate.substring(0, 10) : '',
      isCompleted: task.isCompleted,
      isReOpened: task.isReOpened,
      rowVersion: task.rowVersion ?? ''
    };
    if (modeChanged) {
      this.triggerFormFlip();
    }
  }

  private triggerFormFlip(): void {
    if (this.formFlip()) {
      this.formFlip.set(false);
    }

    requestAnimationFrame(() => {
      this.formFlip.set(true);
      setTimeout(() => {
        this.formFlip.set(false);
        this.syncFormPanelHeight();
        this.updateFormPanelFloat();
      }, 560);
    });
  }

  private syncFormPanelHeight(): void {
    const formElement = this.formPanel?.nativeElement;
    if (!formElement) {
      return;
    }

    this.formPanelHeight.set(formElement.offsetHeight);
  }

  private updateFormPanelFloat(): void {
    const listElement = this.listPanel?.nativeElement;
    const formElement = this.formPanel?.nativeElement;
    if (!listElement || !formElement) {
      this.formPanelFloating.set(false);
      return;
    }

    const margin = 16;
    const listRect = listElement.getBoundingClientRect();
    const slot = formElement.parentElement;
    const slotRect = slot?.getBoundingClientRect();
    const splitRect = listElement.parentElement?.getBoundingClientRect();
    const availableHeight = Math.max(240, window.innerHeight - margin * 2);
    const formHeight = Math.min(this.formPanelHeight() || formElement.offsetHeight, availableHeight);
    const centeredTop = Math.max(margin, (window.innerHeight - formHeight) / 2);
    const listTallerThanViewport = listRect.height > availableHeight;
    const listScrolledPastTop = listRect.top < centeredTop;
    const shouldFloat = listTallerThanViewport && listScrolledPastTop;
    const listBottomNearViewport = listRect.bottom <= window.innerHeight + margin;
    const scrollY = window.scrollY;
    const docHeight = document.documentElement.scrollHeight;
    const nearPageBottom = scrollY + window.innerHeight >= docHeight - margin;

    if (shouldFloat && slotRect) {
      const maxTop = window.innerHeight - formHeight - margin;
      const floatTop = Math.min(Math.max(margin, centeredTop), Math.max(margin, maxTop));

      formElement.style.setProperty('--float-top', `${floatTop}px`);
      formElement.style.setProperty('--float-left', `${slotRect.left}px`);
      formElement.style.setProperty('--float-width', `${slotRect.width}px`);
      formElement.style.setProperty('--float-max-height', `${availableHeight}px`);
    }

    // #region agent log
    fetch('http://127.0.0.1:7500/ingest/2678bf2e-01e7-47e6-9c79-07275ab4ac52',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'97e5ee'},body:JSON.stringify({sessionId:'97e5ee',runId:'post-fix',hypothesisId:'A,C',location:'tasks.ts:updateFormPanelFloat',message:'form panel float metrics',data:{scrollY,docHeight,innerHeight:window.innerHeight,listTop:listRect.top,listBottom:listRect.bottom,slotTop:slotRect?.top,slotBottom:slotRect?.bottom,splitBottom:splitRect?.bottom,formHeight,centeredTop,floatTop:shouldFloat?formElement.style.getPropertyValue('--float-top'):null,shouldFloat,listTallerThanViewport,listScrolledPastTop,listBottomNearViewport,nearPageBottom,formPanelFloating:this.formPanelFloating()},timestamp:Date.now()})}).catch(()=>{});
    // #endregion

    this.formPanelFloating.set(shouldFloat);
  }

  private daysUntilDue(dueDate: string): number {
    const due = this.parseDateOnly(dueDate);
    const today = this.startOfToday();
    const msPerDay = 24 * 60 * 60 * 1000;
    return Math.round((due.getTime() - today.getTime()) / msPerDay);
  }

  private daysLeftForTask(task: TaskDto): number | null {
    if (task.isCompleted || !task.dueDate) {
      return null;
    }

    const daysLeft = this.daysUntilDue(task.dueDate);
    if (daysLeft < 0 || daysLeft >= 10) {
      return null;
    }

    return daysLeft;
  }

  private isDueWithinTenDays(task: TaskDto): boolean {
    return this.daysLeftForTask(task) !== null;
  }

  private descriptionWordCount(text: string | null | undefined): number {
    const value = text?.trim();
    if (!value) {
      return 0;
    }
    return value.split(/\s+/).length;
  }

  private parseDateOnly(iso: string): Date {
    const [year, month, day] = iso.substring(0, 10).split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  private startOfToday(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  private emptyForm(): TaskAddRequest & { id?: number; rowVersion?: string } {
    return {
      title: '',
      description: '',
      priority: 1,
      dueDate: '',
      isCompleted: false,
      isReOpened: false
    };
  }

  private readError(err: unknown, fallback: string): string {
    const anyErr = err as {
      status?: number;
      error?: {
        detail?: string;
        title?: string;
        message?: string;
        errorCode?: string;
        developerMessage?: string;
      };
    };

    const detail = anyErr?.error?.detail;
    const developerMessage = anyErr?.error?.developerMessage;

    // Prefer API generic/safe detail; avoid EF wrapper text
    if (detail && !detail.includes('See the inner exception for details')) {
      return detail;
    }

    if (developerMessage) {
      return developerMessage;
    }

    if (anyErr?.status === 500) {
      return fallback;
    }

    return anyErr?.error?.message || anyErr?.error?.title || fallback;
  }
}
