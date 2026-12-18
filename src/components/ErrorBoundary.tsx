import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw, GraduationCap } from 'lucide-react';
import { audioController } from '../lib/audioEngine';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  resetCounter: number;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    error: null,
    resetCounter: 0,
  };

  public static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[DSP is Fun] Uncaught runtime error:', error, errorInfo);
    try {
      audioController.stop();
    } catch {
      // Ignore audio cleanup errors during recovery
    }
  }

  private handleResetLaboratory = () => {
    try {
      audioController.stop();
    } catch {
      // Ignore audio cleanup errors during recovery
    }
    this.setState((prev) => ({
      hasError: false,
      error: null,
      resetCounter: prev.resetCounter + 1,
    }));
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <span className="text-base font-bold tracking-tight text-emerald-700 dark:text-emerald-400">
                DSP is Fun
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-emerald-300/90">
                <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Middle Technical University</span>
              </span>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 min-w-0">
                <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Laboratory Signal Engine Interrupted
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  An unexpected runtime error occurred while computing or rendering the
                  workspace. Diagnostics have been logged to the browser console.
                </p>
              </div>
            </div>

            {this.state.error?.message && (
              <div className="bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 font-mono text-[11px] text-rose-700 dark:text-rose-300 break-words">
                {this.state.error.message}
              </div>
            )}

            <div className="flex items-center justify-end pt-1">
              <button
                type="button"
                onClick={this.handleResetLaboratory}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 hover:bg-emerald-500 dark:hover:bg-emerald-400 transition-colors shadow-sm"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Laboratory</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <React.Fragment key={this.state.resetCounter}>
        {this.props.children}
      </React.Fragment>
    );
  }
}
