import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'An unexpected application error occurred.';
    try {
      const parsed = JSON.parse(message) as { error?: string; operationType?: string; path?: string };
      if (parsed?.error) {
        if (parsed.error.includes('Quota exceeded')) {
          message =
            'Firestore daily free-tier quota exceeded. Quota resets tomorrow; check the Spark plan limits in Firebase.';
        } else {
          message = `Database ${parsed.operationType || 'operation'} error${parsed.path ? ` (${parsed.path})` : ''}: ${parsed.error}`;
        }
      }
    } catch {
      // Keep raw error message
    }
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-dawn-atmosphere text-[#0F2940] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-white border border-[#FFB899] p-6 shadow-xl space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-[#FFF1EB] text-[#B43C00] flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold">Unable to complete request</h1>
              <p className="text-sm text-[#48657E] mt-1 leading-relaxed">{this.state.message}</p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload eRejuvinate</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
