import { QueryClient } from "@tanstack/react-query";
import { queryRetryDelay, shouldRetryQuery } from "./retryPolicy";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Only transient failures (network, 408, 429, 5xx) are retried; a 4xx fails fast
      retry: shouldRetryQuery,
      retryDelay: queryRetryDelay,
    },
    mutations: {
      // Never repeat a write on our own: it may have reached the server already
      // (an order placed twice). The error is shown and the user decides to try again.
      retry: false,
    },
  },
});

export default queryClient;
