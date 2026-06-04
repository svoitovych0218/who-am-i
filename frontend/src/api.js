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
