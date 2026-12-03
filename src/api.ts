import { auth } from './firebase.ts';

async function getBearerHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first to access AI features.');
  }
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

export async function postEduPilotJson<T>(endpoint: string, body: unknown): Promise<T> {
  const authHeaders = await getBearerHeader();
  const res = await fetch(`/api/edupilot${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function postEduPilotForm<T>(endpoint: string, formData: FormData): Promise<T> {
  const authHeaders = await getBearerHeader();
  const res = await fetch(`/api/edupilot${endpoint}`, {
    method: 'POST',
    headers: authHeaders,
    body: formData,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchHealthStatus(): Promise<{
  status: string;
  app: string;
  aiConfigured: boolean;
  sandboxConfigured: boolean;
}> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error('Health check failed');
  }
  return res.json();
}
