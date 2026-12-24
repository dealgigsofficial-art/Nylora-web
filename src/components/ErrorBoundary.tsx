import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Nylora ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-dvh w-full bg-[#050507] text-[#F4F4F6] flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-[28px] bg-[#09080d] border border-white/12 p-6 text-center space-y-4 shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#EC4899]/15 border border-[#EC4899]/40 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-[#EC4899]" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-lg font-bold text-white">Something paused briefly</h1>
            <p className="text-xs text-[#C8C8D4] leading-relaxed">
              {this.state.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              window.location.reload();
            }}
            className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F5D08A] text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <RefreshCw className="w-4 h-4" /> Reload Nylora
          </button>
        </div>
      </div>
    );
  }
}
