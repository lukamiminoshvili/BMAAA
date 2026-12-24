import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const SUPABASE_URL = (process.env.VITE_SUPABASE_URL || 'https://dgtbrnteqknzibowcqlq.supabase.co').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_WezxubuPSaj404YCer1eJg_rtgTLWie';
const SUPABASE_SERVICE_ROLE_KEY = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const GOOGLE_MAPS_API_KEY = String(process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MEDIA_BUCKET = 'post-media';
const DEFAULT_SITE_NAME = 'BMA | ბმა';
const DEFAULT_DESCRIPTION = 'ერთმანეთის დახმარება გვაერთიანებს — დაკარგული და ნაპოვნი ცხოველები, წიგნების გაცვლა, სოციალური მხარდაჭერა, თავშესაფრები და მოვლენები.';

const STATUS_LABEL_MAP = new Map<string, string>([
  ['lost', 'დაკარგული'],
  ['დაიკარგა', 'დაიკარგა'],
  ['დაკარგული', 'დაკარგული'],
  ['found', 'ნაპოვნი'],
  ['ნაპოვნია', 'ნაპოვნია'],
  ['ნაპოვნი', 'ნაპოვნი'],
  ['giving_away', 'ჩუქდება'],
  ['ვჩუქნი', 'ვჩუქნი'],
  ['ჩუქდება', 'ჩუქდება'],
  ['გაიცემა', 'გაიცემა'],
  ['looking_for_home', 'ვეძებ სახლს'],
  ['ვეძებ სახლს', 'ვეძებ სახლს'],
  ['შვილად აყვანა', 'შვილად აყვანა'],
  ['urgent', 'სასწრაფო'],
  ['სასწრაფო', 'სასწრაფო'],
  ['დახმარება სჭირდება', 'დახმარება სჭირდება'],
  ['საჭიროა დახმარება', 'დახმარება სჭირდება'],
  ['მატერიალური დახმარება', 'მატერიალური დახმარება'],
  ['ბავშვების სახლი', 'ბავშვების სახლი'],
  ['მოხუცთა სახლი', 'მოხუცთა სახლი'],
  ['ცხოველთა სახლი', 'ცხოველთა სახლი'],
  ['თავშესაფარში ვიზიტი', 'თავშესაფარში ვიზიტი'],
  ['თავშესაფრის ვიზიტი', 'თავშესაფრის ვიზიტი'],
  ['სხვა', 'სხვა'],
]);

const CLOSED_MARKER_RE = /\s*\[BMA_CLOSED(?::[^\]]*)?\]\s*/gi;

function escapeHtmlAttr(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForInlineScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function isValidPostId(rawId: string): boolean {
  const id = String(rawId || '').trim();
  return id.length > 0 && id.length <= 80 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getRequestOrigin(req: express.Request): string {
  const envOrigin = String(process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envOrigin && isSafeHttpUrl(envOrigin)) {
    return envOrigin;
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = forwardedProto === 'https' || forwardedProto === 'http' ? forwardedProto : (req.protocol || 'https');
  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const host = forwardedHost || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function extractPrimaryImageUrl(row: Record<string, unknown>, origin: string): string {
  const fallback = `${origin}/assets/aistudio/BMA22_952c2852.png`;
  const candidates: unknown[] = [];

  if (Array.isArray(row.media)) {
    for (const item of row.media) {
      if (item && typeof item === 'object') {
        const mediaObj = item as Record<string, unknown>;
        if (String(mediaObj.type || '').toLowerCase() !== 'video') {
          candidates.push(mediaObj.url || mediaObj.src);
        }
      } else if (typeof item === 'string' && !/\.(mp4|m4v|webm|mov)(\?|#|$)/i.test(item)) {
        candidates.push(item);
      }
    }
  }
  if (Array.isArray(row.photos)) {
    candidates.push(...row.photos);
  }
  candidates.push(row.image_url, row.photo);

  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const clean = candidate.trim();
      if (clean && isSafeHttpUrl(clean)) {
        return clean;
      }
    }
  }
  return fallback;
}

function stripClosedMarker(text: string): string {
  return String(text || '').replace(CLOSED_MARKER_RE, ' ').replace(/\s+/g, ' ').trim();
}

function truncateText(text: string, maxLen: number): string {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(0, maxLen - 1)).trim()}…`;
}

function resolveStatusLabel(row: Record<string, unknown>): string {
  const raw = String(row.post_status || row.listing_status || row.sub_status || '').trim();
  if (!raw) return '';
  return STATUS_LABEL_MAP.get(raw.toLowerCase()) || STATUS_LABEL_MAP.get(raw) || raw;
}

function isRowClosed(row: Record<string, unknown>): boolean {
  if (row.is_closed === true || row.isClosed === true) return true;
  if (typeof row.closed_at === 'string' && row.closed_at.trim()) return true;
  return CLOSED_MARKER_RE.test(String(row.description || ''));
}

async function fetchApprovedPost(postId: string): Promise<Record<string, unknown> | null> {
  if (!isValidPostId(postId)) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const params = new URLSearchParams({
      select: '*',
      id: `eq.${postId}`,
      status: 'eq.approved',
      limit: '1',
    });
    const response = await fetch(`${SUPABASE_URL}/rest/v1/posts?${params.toString()}`, {
      headers: {
        apikey: SUPABASE_KEY,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const rows = (await response.json()) as unknown;
    if (!Array.isArray(rows) || !rows.length || typeof rows[0] !== 'object' || !rows[0]) {
      return null;
    }
    return rows[0] as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function injectConfigScript(html: string, initialPostId = '', addBaseHref = false): string {
  const payload = {
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    supabaseUrl: SUPABASE_URL,
  };
  const baseTag = addBaseHref ? '<base href="/">\n  ' : '';
  const snippet = `<script>window.BMA_PUBLIC_CONFIG=${safeJsonForInlineScript(payload)};${initialPostId ? `window.BMA_INITIAL_POST_ID=${safeJsonForInlineScript(initialPostId)};` : ''}</script>`;
  if (addBaseHref && /<head[^>]*>/i.test(html) && !/<base\s/i.test(html)) {
    html = html.replace(/<head([^>]*)>/i, `<head$1>\n  ${baseTag}`);
  }
  if (html.includes('</head>')) {
    return html.replace('</head>', `${snippet}\n</head>`);
  }
  return `${snippet}\n${html}`;
}

function replaceMetaTags(
  html: string,
  meta: {
    title: string;
    description: string;
    url: string;
    image: string;
    imageAlt: string;
    type: string;
  }
): string {
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeUrl = escapeHtmlAttr(meta.url);
  const safeImage = escapeHtmlAttr(meta.image);
  const safeImageAlt = escapeHtmlAttr(meta.imageAlt);
  const safeType = escapeHtmlAttr(meta.type);

  const ogBlock = [
    `<title>${safeTitle}</title>`,
    `<meta name="description" content="${safeDesc}">`,
    `<link rel="canonical" href="${safeUrl}">`,
    `<meta property="og:site_name" content="${escapeHtmlAttr(DEFAULT_SITE_NAME)}">`,
    `<meta property="og:type" content="${safeType}">`,
    `<meta property="og:url" content="${safeUrl}">`,
    `<meta property="og:title" content="${safeTitle}">`,
    `<meta property="og:description" content="${safeDesc}">`,
    `<meta property="og:image" content="${safeImage}">`,
    `<meta property="og:image:secure_url" content="${safeImage}">`,
    `<meta property="og:image:alt" content="${safeImageAlt}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${safeTitle}">`,
    `<meta name="twitter:description" content="${safeDesc}">`,
    `<meta name="twitter:image" content="${safeImage}">`,
    `<meta name="twitter:image:alt" content="${safeImageAlt}">`,
  ].join('\n  ');

  let updated = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+(?:name|property)="(?:description|og:[^"]+|twitter:[^"]+)"[^>]*>\s*/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '');

  if (updated.includes('</head>')) {
    return updated.replace('</head>', `  ${ogBlock}\n</head>`);
  }
  return `${ogBlock}\n${updated}`;
}

// Lightweight in-memory rate limit for reverse geocoding requests
const geocodeRateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkGeocodeRateLimit(ip: string): boolean {
  const now = Date.now();
  const existing = geocodeRateBuckets.get(ip);
  if (!existing || now > existing.resetAt) {
    geocodeRateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (existing.count >= 25) return false;
  existing.count += 1;
  return true;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);

  app.get('/api/public-config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    });
  });

  app.delete('/api/account', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    const authHeader = String(req.headers.authorization || '').trim();
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    const accessToken = bearerMatch?.[1]?.trim() || '';
    if (!accessToken) {
      res.status(401).json({
        error: 'ანგარიშის წასაშლელად შედით ანგარიშში.',
        code: 'UNAUTHORIZED',
      });
      return;
    }

    // Derive the authenticated user ID exclusively from Supabase Auth (never trust client-supplied IDs).
    let userId = '';
    try {
      const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        method: 'GET',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (!userRes.ok) {
        res.status(401).json({
          error: 'სესია ვადაგასულია. გთხოვთ ხელახლა შეხვიდეთ ანგარიშში.',
          code: 'SESSION_EXPIRED',
        });
        return;
      }
      const userData = (await userRes.json()) as { id?: unknown };
      const candidateId = String(userData?.id || '').trim();
      if (!UUID_RE.test(candidateId)) {
        res.status(401).json({
          error: 'ანგარიში ვერ მოიძებნა ან წაშლის უფლება არ გაქვთ.',
          code: 'INVALID_USER',
        });
        return;
      }
      userId = candidateId;
    } catch {
      res.status(502).json({
        error: 'ანგარიშის წაშლა ვერ მოხერხდა სერვერის შეცდომის გამო. ანგარიში არ წაშლილა.',
        code: 'AUTH_CHECK_FAILED',
      });
      return;
    }

    // Path A: Full server-side permanent deletion using SUPABASE_SERVICE_ROLE_KEY.
    if (SUPABASE_SERVICE_ROLE_KEY) {
      const adminHeaders = {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      };

      const extractStoragePaths = (row: Record<string, unknown>): string[] => {
        const urls: unknown[] = [row.image_url, row.photo];
        if (Array.isArray(row.photos)) urls.push(...row.photos);
        if (Array.isArray(row.video_urls)) urls.push(...row.video_urls);
        if (Array.isArray(row.media)) {
          for (const item of row.media) {
            if (typeof item === 'string') urls.push(item);
            else if (item && typeof item === 'object') {
              const obj = item as Record<string, unknown>;
              urls.push(obj.url, obj.src, obj.path);
            }
          }
        }
        const marker = `/storage/v1/object/public/${MEDIA_BUCKET}/`;
        const paths = new Set<string>();
        for (const raw of urls) {
          if (typeof raw !== 'string') continue;
          const clean = raw.trim();
          const idx = clean.indexOf(marker);
          if (idx >= 0) {
            const rel = clean.slice(idx + marker.length).split(/[?#]/)[0];
            if (rel && !rel.includes('..')) {
              paths.add(decodeURIComponent(rel));
            }
          }
        }
        return Array.from(paths);
      };

      try {
        // 1. Best-effort cleanup of owned post media and avatar objects in Storage.
        try {
          const mediaPaths = new Set<string>();
          const postRowsRes = await fetch(
            `${SUPABASE_URL}/rest/v1/posts?select=photos,video_urls,media,image_url,photo&or=(author_id.eq.${encodeURIComponent(userId)},user_id.eq.${encodeURIComponent(userId)})`,
            { method: 'GET', headers: adminHeaders }
          );
          if (postRowsRes.ok) {
            const rows = (await postRowsRes.json()) as unknown;
            if (Array.isArray(rows)) {
              for (const row of rows) {
                if (row && typeof row === 'object') {
                  for (const p of extractStoragePaths(row as Record<string, unknown>)) {
                    mediaPaths.add(p);
                  }
                }
              }
            }
          }
          const avatarListRes = await fetch(`${SUPABASE_URL}/storage/v1/object/list/${MEDIA_BUCKET}`, {
            method: 'POST',
            headers: { ...adminHeaders, 'Content-Type': 'application/json' },
            body: JSON.stringify({ prefix: `avatars/${userId}`, limit: 100 }),
          });
          if (avatarListRes.ok) {
            const items = (await avatarListRes.json()) as unknown;
            if (Array.isArray(items)) {
              for (const item of items) {
                const name = item && typeof item === 'object' ? String((item as Record<string, unknown>).name || '').trim() : '';
                if (name && !name.includes('..') && !name.includes('/')) {
                  mediaPaths.add(`avatars/${userId}/${name}`);
                }
              }
            }
          }
          if (mediaPaths.size > 0) {
            await fetch(`${SUPABASE_URL}/storage/v1/object/${MEDIA_BUCKET}`, {
              method: 'DELETE',
              headers: { ...adminHeaders, 'Content-Type': 'application/json' },
              body: JSON.stringify({ prefixes: Array.from(mediaPaths) }),
            });
          }
        } catch {
          // Storage cleanup is best-effort and must not block account deletion.
        }

        // 2. Delete all posts owned by this user.
        const deletePostsRes = await fetch(
          `${SUPABASE_URL}/rest/v1/posts?or=(author_id.eq.${encodeURIComponent(userId)},user_id.eq.${encodeURIComponent(userId)})`,
          {
            method: 'DELETE',
            headers: { ...adminHeaders, Prefer: 'return=minimal' },
          }
        );
        if (!deletePostsRes.ok) {
          res.status(502).json({
            error: 'ანგარიშის წაშლა ვერ მოხერხდა სერვერის შეცდომის გამო. ანგარიში არ წაშლილა.',
            code: 'POSTS_DELETE_FAILED',
          });
          return;
        }

        // 3. Delete profile row if table exists.
        const deleteProfileRes = await fetch(
          `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}`,
          {
            method: 'DELETE',
            headers: { ...adminHeaders, Prefer: 'return=minimal' },
          }
        );
        if (!deleteProfileRes.ok && deleteProfileRes.status !== 404) {
          res.status(502).json({
            error: 'ანგარიშის წაშლა ვერ მოხერხდა სერვერის შეცდომის გამო. ანგარიში არ წაშლილა.',
            code: 'PROFILE_DELETE_FAILED',
          });
          return;
        }

        // 4. Permanently delete the Supabase Auth user (cascades sessions & refresh tokens).
        const deleteAuthRes = await fetch(
          `${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(userId)}`,
          {
            method: 'DELETE',
            headers: { ...adminHeaders, 'Content-Type': 'application/json' },
            body: JSON.stringify({ should_soft_delete: false }),
          }
        );
        if (!deleteAuthRes.ok) {
          res.status(502).json({
            error: 'ანგარიშის წაშლა ვერ მოხერხდა სერვერის შეცდომის გამო. ანგარიში არ წაშლილა.',
            code: 'AUTH_DELETE_FAILED',
          });
          return;
        }

        res.status(200).json({ deleted: true, method: 'admin' });
        return;
      } catch {
        res.status(502).json({
          error: 'ანგარიშის წაშლა ვერ მოხერხდა სერვერის შეცდომის გამო. ანგარიში არ წაშლილა.',
          code: 'DELETE_FAILED',
        });
        return;
      }
    }

    // Path B: Authenticated self-service deletion RPC (public.delete_own_account).
    try {
      const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_own_account`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: '{}',
      });
      if (rpcRes.ok) {
        res.status(200).json({ deleted: true, method: 'rpc' });
        return;
      }

      const rawText = await rpcRes.text();
      let errData: { code?: string; message?: string } = {};
      if (rawText) {
        try {
          errData = JSON.parse(rawText) as { code?: string; message?: string };
        } catch {
          errData = { message: rawText };
        }
      }
      const errCode = String(errData.code || '');
      const errMsg = String(errData.message || '');

      if (
        rpcRes.status === 404 ||
        errCode === 'PGRST202' ||
        errCode === '42883' ||
        /could not find the function|function .*delete_own_account.* does not exist/i.test(errMsg)
      ) {
        res.status(503).json({
          error: 'ანგარიშის სამუდამო წაშლა სერვერზე ჯერ არ არის კონფიგურირებული. სერვერზე დაამატეთ SUPABASE_SERVICE_ROLE_KEY ან გაუშვით განახლებული supabase/schema.sql.',
          code: 'DELETE_NOT_CONFIGURED',
        });
        return;
      }

      res.status(502).json({
        error: 'ანგარიშის წაშლა ვერ მოხერხდა სერვერის შეცდომის გამო. ანგარიში არ წაშლილა.',
        code: 'RPC_DELETE_FAILED',
      });
    } catch {
      res.status(502).json({
        error: 'ანგარიშის წაშლა ვერ მოხერხდა სერვერის შეცდომის გამო. ანგარიში არ წაშლილა.',
        code: 'DELETE_FAILED',
      });
    }
  });

  app.get('/api/geocode/reverse', async (req, res) => {
    const clientIp = String(req.ip || req.socket.remoteAddress || 'unknown');
    if (!checkGeocodeRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }

    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Invalid coordinates.' });
      return;
    }

    if (!GOOGLE_MAPS_API_KEY) {
      res.status(503).json({ error: 'Maps API key is not configured.' });
      return;
    }

    try {
      const params = new URLSearchParams({
        latlng: `${lat.toFixed(6)},${lng.toFixed(6)}`,
        language: 'ka',
        key: GOOGLE_MAPS_API_KEY,
      });
      const response = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?${params.toString()}`);
      if (response.status === 429) {
        res.status(429).json({ error: 'Geocoding quota exceeded.' });
        return;
      }
      const data = (await response.json()) as {
        status?: string;
        results?: Array<{ formatted_address?: string }>;
        error_message?: string;
      };
      if (data.status === 'OVER_QUERY_LIMIT') {
        res.status(429).json({ error: 'Geocoding quota exceeded.' });
        return;
      }
      if (data.status === 'REQUEST_DENIED') {
        res.status(403).json({ error: 'Geocoding request denied.' });
        return;
      }
      const formattedAddress = String(data.results?.[0]?.formatted_address || '').trim();
      res.json({ formattedAddress, status: data.status || 'OK' });
    } catch {
      res.status(502).json({ error: 'Reverse geocoding failed.' });
    }
  });

  const distDir = path.resolve(__dirname, 'dist');
  let viteServer: {
    middlewares: express.RequestHandler;
    transformIndexHtml: (url: string, html: string) => Promise<string>;
  } | null = null;

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    viteServer = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'custom',
    });
  }

  const readBaseHtml = (fileName: string): string | null => {
    const safeFile = path.basename(fileName);
    const targetPath = isProduction
      ? path.resolve(distDir, safeFile)
      : path.resolve(__dirname, safeFile);
    if (!fs.existsSync(targetPath)) return null;
    return fs.readFileSync(targetPath, 'utf-8');
  };

  const renderHtml = async (req: express.Request, res: express.Response, fileName: string, initialPostId = '', customMeta?: {
    title: string;
    description: string;
    url: string;
    image: string;
    imageAlt: string;
    type: string;
  }) => {
    const raw = readBaseHtml(fileName);
    if (!raw) {
      res.status(404).send('Not found');
      return;
    }
    let html = raw;
    if (viteServer) {
      html = await viteServer.transformIndexHtml(req.originalUrl, html);
      html = html.replace(/<script\s+type="module"\s+src="\/@vite\/client"><\/script>\s*/gi, '');
    }
    if (customMeta) {
      html = replaceMetaTags(html, customMeta);
    }
    const needsBaseHref = req.path.startsWith('/posts/') || req.path.startsWith('/listings/');
    html = injectConfigScript(html, initialPostId, needsBaseHref);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.status(200).send(html);
  };

  // Shareable listing routes with server-side Open Graph meta tags for Messenger previews
  const STATIC_EXT_RE = /\.(css|js|mjs|map|json|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|eot|mp4|webm|html)$/i;
  const handleListingShareRoute = async (req: express.Request, res: express.Response) => {
    const rawId = String(req.params.id || '').trim();
    if (STATIC_EXT_RE.test(rawId) && !/[\\/]/.test(rawId)) {
      res.redirect(302, `/${encodeURIComponent(rawId)}`);
      return;
    }
    const origin = getRequestOrigin(req);
    const canonicalUrl = `${origin}/posts/${encodeURIComponent(rawId)}`;

    if (!isValidPostId(rawId)) {
      await renderHtml(req, res, 'index.html', '', {
        title: DEFAULT_SITE_NAME,
        description: DEFAULT_DESCRIPTION,
        url: origin,
        image: `${origin}/assets/aistudio/BMA22_952c2852.png`,
        imageAlt: DEFAULT_SITE_NAME,
        type: 'website',
      });
      return;
    }

    const post = await fetchApprovedPost(rawId);
    if (!post) {
      await renderHtml(req, res, 'index.html', rawId, {
        title: DEFAULT_SITE_NAME,
        description: DEFAULT_DESCRIPTION,
        url: canonicalUrl,
        image: `${origin}/assets/aistudio/BMA22_952c2852.png`,
        imageAlt: DEFAULT_SITE_NAME,
        type: 'website',
      });
      return;
    }

    const rawTitle = String(post.title || DEFAULT_SITE_NAME).trim();
    const statusLabel = resolveStatusLabel(post);
    const closed = isRowClosed(post);
    const prefixParts = [statusLabel, closed ? 'დახურულია' : ''].filter(Boolean);
    const ogTitle = prefixParts.length
      ? `${prefixParts.join(' · ')} — ${rawTitle} | BMA`
      : `${rawTitle} | BMA`;

    const cleanDesc = stripClosedMarker(String(post.description || ''));
    const locationText = String(post.formatted_address || post.location || '').trim();
    const summaryParts = [
      statusLabel ? `[${statusLabel}${closed ? ' · დახურულია' : ''}]` : '',
      locationText ? `📍 ${locationText}` : '',
      cleanDesc,
    ].filter(Boolean);
    const ogDescription = truncateText(summaryParts.join(' — ') || DEFAULT_DESCRIPTION, 200);
    const ogImage = extractPrimaryImageUrl(post, origin);

    await renderHtml(req, res, 'index.html', rawId, {
      title: ogTitle,
      description: ogDescription,
      url: canonicalUrl,
      image: ogImage,
      imageAlt: rawTitle,
      type: 'article',
    });
  };

  app.get('/posts/:id', handleListingShareRoute);
  app.get('/listings/:id', handleListingShareRoute);

  // Serve multi-page HTML files with injected public runtime config (and dynamic OG if ?post= is present)
  const htmlPages = [
    'index.html',
    'animals.html',
    'books.html',
    'help.html',
    'shelters.html',
    'events.html',
    'profile.html',
    'messages.html',
    'admin.html',
  ];

  app.get('/', async (req, res) => {
    const queryPostId = String(req.query.post || '').trim();
    if (queryPostId && isValidPostId(queryPostId)) {
      const origin = getRequestOrigin(req);
      const post = await fetchApprovedPost(queryPostId);
      if (post) {
        const rawTitle = String(post.title || DEFAULT_SITE_NAME).trim();
        const statusLabel = resolveStatusLabel(post);
        const closed = isRowClosed(post);
        const prefixParts = [statusLabel, closed ? 'დახურულია' : ''].filter(Boolean);
        const ogTitle = prefixParts.length
          ? `${prefixParts.join(' · ')} — ${rawTitle} | BMA`
          : `${rawTitle} | BMA`;
        const cleanDesc = stripClosedMarker(String(post.description || ''));
        const locationText = String(post.formatted_address || post.location || '').trim();
        const summaryParts = [
          statusLabel ? `[${statusLabel}${closed ? ' · დახურულია' : ''}]` : '',
          locationText ? `📍 ${locationText}` : '',
          cleanDesc,
        ].filter(Boolean);
        await renderHtml(req, res, 'index.html', queryPostId, {
          title: ogTitle,
          description: truncateText(summaryParts.join(' — ') || DEFAULT_DESCRIPTION, 200),
          url: `${origin}/posts/${encodeURIComponent(queryPostId)}`,
          image: extractPrimaryImageUrl(post, origin),
          imageAlt: rawTitle,
          type: 'article',
        });
        return;
      }
    }
    await renderHtml(req, res, 'index.html');
  });

  for (const page of htmlPages) {
    app.get(`/${page}`, async (req, res) => {
      await renderHtml(req, res, page);
    });
  }

  // Ensure /posts/<id>/index.css or relative assets still resolve properly
  app.use('/posts', (req, res, next) => {
    const rel = req.path.replace(/^\/+/, '');
    if (rel && !rel.includes('/') && !isValidPostId(rel)) {
      res.redirect(302, `/${rel}`);
      return;
    }
    next();
  });

  if (viteServer) {
    app.use(viteServer.middlewares);
  } else {
    app.use(express.static(distDir));
  }

  // Fallback for other routes
  app.use(async (req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) {
      next();
      return;
    }
    if (path.extname(req.path)) {
      next();
      return;
    }
    await renderHtml(req, res, 'index.html');
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BMA server listening on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
