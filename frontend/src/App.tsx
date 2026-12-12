import { AppRoutes } from "@/app/router";
import { ErrorBoundary } from "@/components/feedback/ErrorBoundary";

export default function App() {
  return (
    <ErrorBoundary>
      <AppRoutes />
    </ErrorBoundary>
  );
}
