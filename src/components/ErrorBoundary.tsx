import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  failed: boolean;
}

/** Last-resort guard so a rendering bug shows a calm message instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ui_error', error.message, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-xl font-bold">Something went wrong · ಏನೋ ತಪ್ಪಾಗಿದೆ</h1>
        <button type="button" className="btn btn-primary mt-6" onClick={() => window.location.assign('/')}>
          Reload · ಮರುಲೋಡ್ ಮಾಡಿ
        </button>
      </div>
    );
  }
}
