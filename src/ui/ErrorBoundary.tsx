import { Component, type ReactNode } from 'react';

export interface ErrorBoundaryProps {
  children: ReactNode;
  onReset: () => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  handleReset = () => {
    this.setState({ error: null });
    this.props.onReset();
  };

  render() {
    if (this.state.error) {
      return (
        <div className="fatal-screen" role="alert">
          <div className="dialog-card">
            <h1 className="dialog-title">Something went wrong</h1>
            <p className="dialog-body">{this.state.error.message || 'An unexpected error occurred.'}</p>
            <div className="dialog-actions">
              <button type="button" className="btn-red" onClick={this.handleReset}>
                Back to start screen
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
