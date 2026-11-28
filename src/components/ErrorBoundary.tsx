import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F3E9] text-[#38271F] flex items-center justify-center p-6 parchment-grain">
          <div className="max-w-lg w-full border border-[#D9C8AE] bg-[#FBF8F2] p-8 text-center">
            <p className="text-xs tracking-[0.18em] uppercase text-[#846232] mb-3">
              BNS Kannada Kavanagalu
            </p>
            <h1 className="font-editorial text-3xl text-[#241A16] mb-3">
              Something interrupted the library
            </h1>
            <p className="text-sm text-[#5C463B] leading-relaxed mb-6">
              We encountered an unexpected issue while loading this page. Your saved poems in Cloud
              Firestore remain safe.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] px-6 py-2.5 bg-[#38271F] text-[#F8F3E9] text-sm font-medium hover:bg-[#241A16] transition-colors cursor-pointer"
              >
                Reload Library
              </button>
              <a
                href="/"
                className="min-h-[44px] inline-flex items-center px-6 py-2.5 border border-[#D9C8AE] text-[#38271F] text-sm font-medium hover:border-[#846232] transition-colors"
              >
                Return Home
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
