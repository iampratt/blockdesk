"use client";

import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || "Unexpected rendering error" };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full flex-1 flex-col items-center justify-center gap-3 bg-canvas p-6 font-mono text-xs text-fg">
          <AlertTriangle className="h-8 w-8 text-warning" />
          <div className="text-sm font-bold">Panel Recovery Mode</div>
          <div className="max-w-md text-center text-fg-muted">{this.state.message}</div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: "" })}
            className="flex items-center gap-1.5 border border-border-input bg-elevated px-3 py-1.5 font-semibold text-fg hover:bg-muted"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reload View
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
