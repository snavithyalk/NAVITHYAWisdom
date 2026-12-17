import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isFirestorePermission: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isFirestorePermission: false,
    };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const rawMsg = error instanceof Error ? error.message : String(error || 'Unexpected error');
    let parsedMessage = rawMsg;
    let isFirestorePermission = false;

    try {
      const parsed = JSON.parse(rawMsg) as { error?: string; operationType?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        isFirestorePermission =
          parsed.error.toLowerCase().includes('permission') ||
          parsed.error.toLowerCase().includes('insufficient');
        parsedMessage = `${parsed.operationType || 'operation'} (${parsed.path || 'database'}): ${parsed.error}`;
      }
    } catch {
      // Plain text error
    }

    return {
      hasError: true,
      message: parsedMessage,
      isFirestorePermission,
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white border border-red-200 rounded-2xl p-6 shadow-lg">
          <div className="flex items-start gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-red-100 text-red-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900">
                පද්ධති දෝෂයක් හඳුනාගන්නා ලදී
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {this.state.isFirestorePermission
                  ? 'Firebase දත්ත සමුදා අවසර දෝෂයක් (Firestore Permission Issue)'
                  : 'Application Runtime Error'}
              </p>
            </div>
          </div>

          <div className="bg-slate-950 text-slate-100 rounded-xl p-3.5 text-xs font-mono-num break-words mb-5">
            {this.state.message}
          </div>

          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '', isFirestorePermission: false })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              නැවත උත්සාහ කරන්න
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-bold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
