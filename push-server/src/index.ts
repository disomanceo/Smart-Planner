import webpush = require('web-push');

interface Env {
  SUBSCRIPTIONS: KVNamespace;
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  VAPID_SUBJECT: string;
  ACTIVITIES_URL: string;
  ALLOWED_ORIGIN: string;
}

type PushSubscriptionJSON = {
  endpoint: string;
  expirationTime?: number | null;
  keys: { p256dh: string; auth: string };
};

type Activity = {
  syncId?: string;
  title?: string;
  date?: string;
  time?: string;
  location?: string;
  status?: string;
  deletedAt?: string;
};

const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...headers } });

async function subscriptionId(endpoint: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('');
}

function configureVapid(env: Env) {
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
}

async function sendOne(env: Env, subscription: PushSubscriptionJSON, payload: object) {
  configureVapid(env);
  try {
    await webpush.sendNotification(subscription as Parameters<typeof webpush.sendNotification>[0], JSON.stringify(payload), { TTL: 3600, urgency: 'high' });
    return true;
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) await env.SUBSCRIPTIONS.delete('sub:' + await subscriptionId(subscription.endpoint));
    console.error('Push delivery failed', status || 'unknown');
    return false;
  }
}

async function sendScheduledReminders(env: Env) {
  const subscriptions = await env.SUBSCRIPTIONS.list({ prefix: 'sub:' });
  if (!subscriptions.keys.length) return;
  const url = new URL(env.ACTIVITIES_URL);
  url.searchParams.set('action', 'list');
  url.searchParams.set('_', String(Date.now()));
  const response = await fetch(url, { redirect: 'follow', headers: { 'cache-control': 'no-cache' } });
  if (!response.ok) throw new Error('Activity source returned HTTP ' + response.status);
  const data = await response.json() as { ok?: boolean; items?: Activity[] };
  if (!data.ok || !Array.isArray(data.items)) throw new Error('Activity source returned an invalid response');

  const now = Date.now();
  const stored: PushSubscriptionJSON[] = [];
  for (const key of subscriptions.keys) {
    const raw = await env.SUBSCRIPTIONS.get(key.name);
    if (raw) { try { stored.push(JSON.parse(raw) as PushSubscriptionJSON); } catch { await env.SUBSCRIPTIONS.delete(key.name); } }
  }

  for (const item of data.items) {
    if (!item.syncId || !item.title || item.status !== 'pending' || item.deletedAt || !item.date) continue;
    const time = item.time || '09:00';
    const eventAt = new Date(`${item.date}T${time}:00+07:00`).getTime();
    if (!Number.isFinite(eventAt) || eventAt <= now) continue;
    for (const leadMinutes of [1440, 30, 15]) {
      const reminderAt = eventAt - leadMinutes * 60_000;
      if (now < reminderAt || now >= reminderAt + 60_000) continue;
      const sentKey = `sent:${item.syncId}:${leadMinutes}`;
      if (await env.SUBSCRIPTIONS.get(sentKey)) continue;
      const lead = leadMinutes === 1440 ? 'พรุ่งนี้' : `อีก ${leadMinutes} นาที`;
      const payload = {
        title: 'Ceo Planner • ใกล้ถึงกำหนดการ',
        body: `${item.title} • ${lead} (${time} น.)${item.location ? ' • ' + item.location : ''}`,
        url: '/',
        tag: `ceo-planner-${item.syncId}-${leadMinutes}`,
        data: { syncId: item.syncId }
      };
      let delivered = false;
      for (const subscription of stored) delivered = (await sendOne(env, subscription, payload)) || delivered;
      if (delivered) await env.SUBSCRIPTIONS.put(sentKey, new Date().toISOString(), { expirationTtl: 60 * 60 * 24 * 7 });
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin') || '';
    const allowed = origin === env.ALLOWED_ORIGIN || origin === 'http://localhost:5173' || origin === 'http://127.0.0.1:5173';
    const cors = {
      'access-control-allow-origin': allowed ? origin : env.ALLOWED_ORIGIN,
      'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
      'access-control-allow-headers': 'Content-Type',
      'vary': 'Origin'
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (origin && !allowed) return json({ ok: false, error: 'Origin not allowed' }, 403, cors);
    const url = new URL(request.url);
    try {
      if (url.pathname === '/health' && request.method === 'GET') return json({ ok: true, service: 'ceo-planner-push' }, 200, cors);
      if (url.pathname === '/vapid-public-key' && request.method === 'GET') return json({ ok: true, publicKey: env.VAPID_PUBLIC_KEY }, 200, cors);
      if (url.pathname === '/subscribe' && request.method === 'POST') {
        const subscription = await request.json() as PushSubscriptionJSON;
        if (!subscription.endpoint?.startsWith('https://') || !subscription.keys?.p256dh || !subscription.keys?.auth) return json({ ok: false, error: 'Invalid push subscription' }, 400, cors);
        const id = await subscriptionId(subscription.endpoint);
        await env.SUBSCRIPTIONS.put('sub:' + id, JSON.stringify(subscription), { expirationTtl: 60 * 60 * 24 * 180 });
        return json({ ok: true }, 200, cors);
      }
      if (url.pathname === '/unsubscribe' && request.method === 'POST') {
        const body = await request.json() as { endpoint?: string };
        if (body.endpoint) await env.SUBSCRIPTIONS.delete('sub:' + await subscriptionId(body.endpoint));
        return json({ ok: true }, 200, cors);
      }
      if (url.pathname === '/test' && request.method === 'POST') {
        const subscription = await request.json() as PushSubscriptionJSON;
        if (!subscription.endpoint?.startsWith('https://') || !subscription.keys?.p256dh || !subscription.keys?.auth) return json({ ok: false, error: 'Invalid push subscription' }, 400, cors);
        const registered = await env.SUBSCRIPTIONS.get('sub:' + await subscriptionId(subscription.endpoint));
        if (!registered) return json({ ok: false, error: 'Device is not registered' }, 403, cors);
        const sent = await sendOne(env, subscription, { title: 'Ceo Planner • ทดสอบการแจ้งเตือน', body: 'Push Server ส่งการแจ้งเตือนได้แล้ว แม้ปิดหน้าแอป', url: '/', tag: 'ceo-planner-push-test-' + Date.now() });
        return json({ ok: sent }, sent ? 200 : 502, cors);
      }
      return json({ ok: false, error: 'Not found' }, 404, cors);
    } catch (error) {
      console.error('Request failed', error);
      return json({ ok: false, error: 'Push service request failed' }, 500, cors);
    }
  },
  async scheduled(_controller: ScheduledController, env: Env, _ctx: ExecutionContext) {
    await sendScheduledReminders(env);
  }
};
