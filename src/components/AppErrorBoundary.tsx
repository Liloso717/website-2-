/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
  compact?: boolean;
  onReset?: () => void;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'Something interrupted this view.';
    return { hasError: true, message };
  }

  componentDidCatch(error: unknown) {
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn('Recovered UI boundary error:', error);
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false, message: '' });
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
            This panel hit a temporary snag.
          </p>
          <p className="text-xs opacity-70 max-w-sm">
            {this.state.message.slice(0, 140)}
          </p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="mt-1 px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold cursor-pointer transition-colors"
          >
            Reload Panel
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
          The page ran into an unexpected error. Tap below to restore cleanly.
        </p>
        <div className="flex items-center gap-3 mt-1">
          <button
            type="button"
            onClick={this.handleRetry}
            className="px-5 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold cursor-pointer transition-colors"
          >
            Try Again
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/20 cursor-pointer transition-colors"
          >
            Refresh Page
          </button>
        </div>
      </div>
    );
  }
}
