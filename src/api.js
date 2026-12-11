// Calls to our own Vercel functions in /api.

export const MEETUP_ID = import.meta.env.VITE_MEETUP_ID || 'poof-poc';

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'content-type': 'application/json', ...options.headers },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `The server answered ${response.status}.`);
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

const post = (path, body) => request(path, { method: 'POST', body: JSON.stringify(body) });

export const api = {
  state: (memberId) =>
    request(`/api/state?meetup=${encodeURIComponent(MEETUP_ID)}&member=${encodeURIComponent(memberId || '')}`),
  checkout: (memberId) => post('/api/checkout', { meetupId: MEETUP_ID, memberId }),
  confirm: (sessionId, memberId) => post('/api/confirm', { sessionId, memberId }),
  location: (memberId, reading) => post('/api/location', { meetupId: MEETUP_ID, memberId, ...reading }),
  reveal: (memberId) => post('/api/reveal', { meetupId: MEETUP_ID, memberId }),
  reset: () => post('/api/reset', {}),
};
