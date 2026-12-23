import { Component } from 'react';

import Icon from './ui/Icon';
/**
 * Universal Error Boundary for ADAB Customer Portal
 * Prevents blank white screens by catching unhandled runtime exceptions in the component tree
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ADAB ErrorBoundary caught an unhandled exception:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    } else {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full max-w-lg mx-auto my-12 p-6 bg-white rounded-3xl border border-red-200 shadow-md text-center space-y-4 animate-fade-in">
          <div className="w-14 h-14 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto text-2xl">
            <Icon name="triangle-exclamation" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-gray-900">
              {this.props.fallbackTitle || 'Unable to load this section'}
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              {this.state.error?.message || 'An unexpected error occurred while rendering the page.'}
            </p>
          </div>
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleReset}
              className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-extrabold hover:bg-emerald-700 transition cursor-pointer shadow-xs"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = '/cart';
              }}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-xs font-bold hover:bg-gray-200 transition cursor-pointer"
            >
              Back to Cart
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
