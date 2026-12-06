import ungDung from '../backend/app.js';

// Vercel rewrites nested API URLs to this single function and preserves their
// original path in __route so Express can continue matching /api/... routes.
export default function xuLyApi(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const duongDanApi = url.searchParams.get('__route');

  if (duongDanApi !== null) {
    url.searchParams.delete('__route');
    const query = url.searchParams.toString();
    req.url = `/api/${duongDanApi}${query ? `?${query}` : ''}`;
  }

  return ungDung(req, res);
}
