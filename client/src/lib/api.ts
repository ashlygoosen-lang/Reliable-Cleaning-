export type FieldErrors = Record<string, string>
export type ApiResult<T = object> = ({ ok: true } & T) | { ok: false; message: string; errors?: FieldErrors }

export async function request<T = object>(path: string, init: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  const response = await fetch(`/api${path}`, {
    method: init.method ?? (init.body ? 'POST' : 'GET'),
    headers: init.body ? { 'Content-Type': 'application/json' } : undefined,
    body: init.body ? JSON.stringify(init.body) : undefined,
    credentials: 'same-origin',
  })
  const data = await response.json().catch(() => ({ ok: false, message: 'Unexpected response from the server.' }))
  if (response.status === 401 && path.startsWith('/staff')) window.dispatchEvent(new Event('rc:signed-out'))
  return data
}

export async function sendEnquiry(values: Record<string, string>) {
  return request<{ message: string; reference: string }>('/enquiries', { body: values }) as Promise<{ ok: boolean; message: string; reference?: string; errors?: FieldErrors }>
}
