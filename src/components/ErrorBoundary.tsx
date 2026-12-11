import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/** Показывает текст ошибки в окне вместо пустого экрана. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Ошибка интерфейса:", error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div
          style={{
            padding: 24,
            height: "100vh",
            overflow: "auto",
            background: "#16171a",
            color: "#ececef",
            fontFamily: "Consolas, monospace",
          }}
        >
          <h2 style={{ margin: "0 0 12px", fontFamily: "Inter, system-ui, sans-serif" }}>
            Ошибка при запуске
          </h2>
          <pre style={{ whiteSpace: "pre-wrap", color: "#f87171", fontSize: 12 }}>
            {this.state.error.stack ?? this.state.error.message}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}