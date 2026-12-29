interface Window {
  dataLayer?: unknown[];
  pm?: { track: (event: string, params?: Record<string, unknown>) => void };
}
