const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

export async function apiFetch<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: 'Error en la petición' }));
    const apiError = new Error(
      error.message || `Error ${res.status}`,
    ) as Error & { status?: number };
    apiError.status = res.status;
    throw apiError;
  }

  return res.json();
}