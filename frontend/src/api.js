function getInitData() {
  return window.Telegram?.WebApp?.initData || null;
}

export async function apiFetch(url, options = {}) {
  const initData = getInitData();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (initData) {
    headers['X-Telegram-Init-Data'] = initData;
  }

  return fetch(url, { ...options, headers });
}

export async function fetchSession() {
  const res = await apiFetch('/api/session');
  if (!res.ok) throw new Error('Failed to load session');
  return res.json();
}

export async function postQuestion(question) {
  const res = await apiFetch('/api/question', {
    method: 'POST',
    body: JSON.stringify({ question }),
  });
  const data = await res.json();
  if (res.status === 429) {
    const err = new Error(data.error || 'Rate limit exceeded');
    err.retryAfter = data.retryAfter;
    throw err;
  }
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export async function postGuess(guess) {
  const res = await apiFetch('/api/guess', {
    method: 'POST',
    body: JSON.stringify({ guess }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export async function fetchLeaderboard() {
  const res = await fetch('/api/leaderboard');
  if (!res.ok) throw new Error('Failed to load leaderboard');
  return res.json();
}
