// Node-side helpers: an authenticated GitHub reader and a small cache.
export function githubGet(token = process.env.GITHUB_TOKEN) {
  return (url) =>
    fetch(url, {
      headers: {
        "User-Agent": "icarus-site",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      signal: AbortSignal.timeout(10000),
    });
}

export function cached(load, fallback, ttl) {
  let value,
    expires = 0,
    pending;
  async function refresh() {
    try {
      value = await load();
      expires = Date.now() + ttl;
    } catch (error) {
      console.warn("GitHub refresh failed:", error.message);
      value ??= fallback;
      expires = Date.now() + 15000;
    }
    return value;
  }
  return async () => {
    if (Date.now() < expires) return value;
    pending ??= refresh().finally(() => {
      pending = null;
    });
    return pending;
  };
}
