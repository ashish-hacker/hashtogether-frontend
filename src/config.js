export function readFrontendConfig(env) {
  const required = [
    'VITE_API_URL', 'VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN',
    'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID',
  ];
  const missing = required.filter((key) => !env[key]?.trim());
  if (missing.length) return { error: `Missing configuration: ${missing.join(', ')}.` };
  let url;
  try {
    url = new URL(env.VITE_API_URL);
  } catch {
    return { error: 'VITE_API_URL must be an absolute HTTP(S) URL.' };
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    return { error: 'VITE_API_URL must be an HTTP(S) origin without a path, credentials, query, or fragment.' };
  }
  if (env.PROD && url.protocol !== 'https:') return { error: 'Production requires an HTTPS backend URL.' };
  return {
    apiUrl: url.origin,
    firebase: {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    },
  };
}
