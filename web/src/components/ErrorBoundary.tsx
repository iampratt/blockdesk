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
        <div className="ob-stage-bg flex h-full flex-1 items-center justify-center p-6">
          <div className="ob-card flex max-w-md flex-col items-center gap-3 p-6 text-center text-xs text-fg">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-warning/12 text-warning">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="text-sm font-bold">Panel Recovery Mode</div>
            <div className="leading-relaxed text-fg-muted">{this.state.message}</div>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: "" })}
              className="mt-1 flex items-center gap-1.5 rounded-lg border border-border-input bg-elevated px-4 py-2 font-semibold text-fg transition-colors hover:bg-muted"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reload View
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
