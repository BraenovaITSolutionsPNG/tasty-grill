import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type DialogKind = 'confirm' | 'prompt' | 'alert';

export interface DialogOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  placeholder?: string;
  defaultValue?: string;
  inputType?: 'text' | 'number';
}

export interface DialogState {
  kind: DialogKind;
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  danger: boolean;
  placeholder: string;
  defaultValue: string;
  inputType: 'text' | 'number';
}

interface Pending {
  state: DialogState;
  resolve: (value: unknown) => void;
}

@Injectable({ providedIn: 'root' })
export class DialogService {
  private readonly _state = new BehaviorSubject<DialogState | null>(null);
  readonly state = this._state.asObservable();
  private pending: Pending | null = null;

  confirm(opts: DialogOptions): Promise<boolean> {
    return this.open('confirm', opts) as Promise<boolean>;
  }

  prompt(opts: DialogOptions): Promise<string | null> {
    return this.open('prompt', opts) as Promise<string | null>;
  }

  alert(opts: DialogOptions): Promise<void> {
    return this.open('alert', opts) as Promise<void>;
  }

  private open(kind: DialogKind, opts: DialogOptions): Promise<unknown> {
    if (this.pending) this.settle(kind === 'prompt' ? null : kind === 'confirm' ? false : undefined);
    const state: DialogState = {
      kind,
      title: opts.title ?? (kind === 'confirm' ? 'Are you sure?' : kind === 'prompt' ? 'Enter a value' : 'Notice'),
      message: opts.message,
      confirmText: opts.confirmText ?? (kind === 'alert' ? 'OK' : 'Confirm'),
      cancelText: opts.cancelText ?? 'Cancel',
      danger: opts.danger ?? kind === 'confirm',
      placeholder: opts.placeholder ?? '',
      defaultValue: opts.defaultValue ?? '',
      inputType: opts.inputType ?? 'text',
    };
    return new Promise((resolve) => {
      this.pending = { state, resolve };
      this._state.next(state);
    });
  }

  submit(value: string): void {
    if (!this.pending) return;
    const { state } = this.pending;
    const result = state.kind === 'confirm' ? true : state.kind === 'prompt' ? value : undefined;
    this.settle(result);
  }

  cancel(): void {
    if (!this.pending) return;
    const { state } = this.pending;
    const result = state.kind === 'confirm' ? false : state.kind === 'prompt' ? null : undefined;
    this.settle(result);
  }

  private settle(result: unknown): void {
    const pending = this.pending;
    this.pending = null;
    this._state.next(null);
    pending?.resolve(result);
  }
}