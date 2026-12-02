import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './client';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,            // treat data as fresh for 30s, avoiding refetch spam
      refetchOnWindowFocus: false,  // mobile users switch apps a lot
      retry: (failureCount, error) => {
        // Retrying a 4xx never helps (bad input, no permission). Only retry network/5xx errors, at most twice.
        if (error instanceof ApiError && error.statusCode < 500) return false;
        return failureCount < 2;
      },
    },
    mutations: {
      retry: false, // never auto-retry writes such as orders or payments, to avoid duplicates
    },
  },
});