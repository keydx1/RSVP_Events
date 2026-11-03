import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/Toaster';
import { setUnauthorizedHandler } from '@/api/client';
import { useAuthStore } from '@/stores/authStore';
import { Button } from '@/components/ui/Button';
import { toUserMessage } from '@/lib/errors';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 20_000,
    },
  },
});

/** A 401 anywhere clears the session so the guards send the user to /login. */
function UnauthorizedBridge() {
  const clear = useAuthStore((s) => s.clear);

  useEffect(() => {
    setUnauthorizedHandler(() => clear());
    return () => setUnauthorizedHandler(null);
  }, [clear]);

  return null;
}

/** Resolve who the cookie session belongs to before rendering any route. */
function SessionBootstrap({ children }: { children: ReactNode }) {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const status = useAuthStore((s) => s.status);

  useEffect(() => {
    if (status === 'idle') void bootstrap();
  }, [status, bootstrap]);

  return <>{children}</>;
}

interface BoundaryState {
  error: Error | null;
}

class ErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[RSVP] unhandled render error', error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="grid min-h-screen place-items-center bg-bg px-4">
        <div className="rsvp-card w-full max-w-md p-6 text-center">
          <h1 className="font-display text-xl font-bold">This page hit an unexpected error</h1>
          <p className="rsvp-hint mt-2">
            {toUserMessage(error, 'Reloading the page usually clears it.')}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button variant="secondary" onClick={() => this.setState({ error: null })}>
              Try again
            </Button>
            <Button onClick={() => window.location.reload()}>Reload page</Button>
          </div>
        </div>
      </div>
    );
  }
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => queryClient);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={client}>
        <UnauthorizedBridge />
        <SessionBootstrap>
          {children}
          <Toaster />
        </SessionBootstrap>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
