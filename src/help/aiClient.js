/** Browser client for the server's assistant endpoints. Keys never reach the browser. */

/** Returns the configured providers, or null when the server cannot be reached. */
export async function fetchAssistantProviders() {
  try {
    const res = await fetch('/api/assistant/status');
    if (!res.ok) return null;
    const data = await res.json();
    return data.providers || [];
  } catch {
    return null;
  }
}

export async function askAssistant({ role, messages, provider }) {
  const res = await fetch('/api/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role, messages, provider }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'The AI assistant is unavailable.');
    error.detail = data.detail || '';
    throw error;
  }
  return data;
}
