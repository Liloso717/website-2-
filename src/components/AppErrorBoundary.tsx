/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  clearStaleServiceWorkersAndCaches,
  isModuleLoadError,
  triggerChunkRecoveryReload,
} from '../utils/lazyWithRetry';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
  compact?: boolean;
  onReset?: () => void;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
  isChunkError: boolean;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '', isChunkError: false };
  }

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    const isChunkError = isModuleLoadError(error);
    const message = isChunkError
      ? 'A fresh app update is ready. Reloading cleanly...'
      : error instanceof Error && error.message
      ? error.message
      : 'Something interrupted this view.';
    return { hasError: true, message, isChunkError };
  }

  componentDidCatch(error: unknown) {
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn('Recovered UI boundary error:', error);
    }
    if (isModuleLoadError(error)) {
      triggerChunkRecoveryReload();
    }
  }

  private handleForceRefresh = () => {
    const cleanup = clearStaleServiceWorkersAndCaches();
    const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, 250));
    void Promise.race([cleanup, timeout]).finally(() => {
      window.location.reload();
    });
  };

  private handleRetry = () => {
    if (this.state.isChunkError) {
      this.handleForceRefresh();
      return;
    }
    this.setState({ hasError: false, message: '', isChunkError: false });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.compact) {
      return (
        <div className="flex flex-col items-center justify-center text-center py-12 px-5 gap-3">
          <p className="text-sm font-semibold text-current">
            {this.state.isChunkError
              ? 'Refreshing to load the latest update...'
              : 'This panel hit a temporary snag.'}
          </p>
          <p className="text-xs opacity-70 max-w-sm">
            {this.state.message.slice(0, 140)}
          </p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="mt-1 px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold cursor-pointer transition-colors"
          >
            {this.state.isChunkError ? 'Refresh App' : 'Reload Panel'}
          </button>
        </div>
      );
    }

    return (
      <div className="min-h-[100dvh] w-full bg-black text-white flex flex-col items-center justify-center px-6 text-center gap-4">
        <p className="text-xs font-mono uppercase tracking-[0.25em] text-amber-300">
          Thewclubbiggs®
        </p>
        <h1 className="text-xl font-bold">Quick Recovery</h1>
        <p className="text-sm text-white/70 max-w-md">
          {this.state.isChunkError
            ? 'A new update was deployed while this page was open. Tap below to refresh cleanly.'
            : 'The page ran into an unexpected error. Tap below to restore cleanly.'}
        </p>
        <div className="flex items-center gap-3 mt-1">
          <button
            type="button"
            onClick={this.handleRetry}
            className="px-5 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold cursor-pointer transition-colors"
          >
            {this.state.isChunkError ? 'Refresh Now' : 'Try Again'}
          </button>
          <button
            type="button"
            onClick={this.handleForceRefresh}
            className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/20 cursor-pointer transition-colors"
          >
            Refresh Page
          </button>
        </div>
      </div>
    );
  }
}
