import React from 'react';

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
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5E7EB] rounded-2xl p-6 md:p-8 shadow-sm">
            <p className="text-xs font-medium text-[#164E3F] mb-2">Isambe Family Archive</p>
            <h1 className="text-2xl font-semibold text-[#111827]">Something went wrong</h1>
            <p className="text-sm text-[#4B5563] mt-2 leading-relaxed">
              The application encountered an unexpected sync or permission error.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 h-10 px-4 text-sm font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
