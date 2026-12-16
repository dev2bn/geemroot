import { Router } from 'express';
import pool from '../db.js';

pool.query(`CREATE TABLE IF NOT EXISTS site_events (
  id BIGSERIAL PRIMARY KEY, sid TEXT NOT NULL, type TEXT NOT NULL, path TEXT, label TEXT,
  device TEXT, os TEXT, browser TEXT, ms INT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`)
  .then(() => pool.query('CREATE INDEX IF NOT EXISTS site_events_created ON site_events (created_at)'))
  .catch((e) => console.error('site_events', e));

const TYPES = ['view', 'click', 'search', 'leave'];
const cut = (v, n) => String(v || '').trim().slice(0, n);

const hits = new Map();
function limiter(req, res, next) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const r = (hits.get(req.ip) || []).filter((t) => now - t < 60000);
  if (r.length >= 120) return res.status(429).end();
  r.push(now);
  hits.set(req.ip, r);
  next();
}

export const trackRouter = Router();
trackRouter.post('/', limiter, async (req, res) => {
  try {
    const b = req.body || {};
    if (!TYPES.includes(b.type) || !b.sid) return res.status(400).end();
    if (/bot|crawl|spider|preview|facebookexternalhit/i.test(req.headers['user-agent'] || '')) return res.status(204).end();
    const ms = Math.min(Math.max(0, Number(b.ms) || 0), 1800000);
    await pool.query(
      'INSERT INTO site_events (sid, type, path, label, device, os, browser, ms) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [cut(b.sid, 40), b.type, cut(b.path, 200), cut(b.label, 80), cut(b.device, 20), cut(b.os, 20), cut(b.browser, 20), ms]
    );
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).end();
  }
});

const router = Router();
router.use((req, res, next) => {
  if (!process.env.ADMIN_KEY || req.headers['x-admin-key'] !== process.env.ADMIN_KEY) {
    return res.status(401).json({ error: 'Non autorisé' });
  }
  next();
});

const W = "created_at >= now() - make_interval(days => $1)";

router.get('/', async (req, res) => {
  try {
    const days = [1, 7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 7;
    const group = (col) => pool.query(
      `SELECT COALESCE(NULLIF(${col}, ''), 'Inconnu') AS label, COUNT(DISTINCT sid)::int AS n
       FROM site_events WHERE type='view' AND ${W} GROUP BY 1 ORDER BY 2 DESC LIMIT 8`, [days]);
    const top = (type) => pool.query(
      `SELECT label, COUNT(*)::int AS n FROM site_events
       WHERE type=$2 AND label <> '' AND ${W} GROUP BY label ORDER BY n DESC LIMIT 10`, [days, type]);
    const [kpi, daily, devices, os, browsers, pages, clicks, searches] = await Promise.all([
      pool.query(`SELECT COUNT(DISTINCT sid) FILTER (WHERE type='view')::int AS visitors,
                         COUNT(*) FILTER (WHERE type='view')::int AS views,
                         COALESCE(SUM(ms) FILTER (WHERE type='leave'),0)::bigint AS total_ms
                  FROM site_events WHERE ${W}`, [days]),
      pool.query(`SELECT to_char(created_at AT TIME ZONE 'Africa/Libreville','YYYY-MM-DD') AS day,
                         COUNT(DISTINCT sid)::int AS visitors, COUNT(*)::int AS views
                  FROM site_events WHERE type='view' AND ${W} GROUP BY 1 ORDER BY 1`, [days]),
      group('device'), group('os'), group('browser'),
      pool.query(`SELECT v.path, v.views, (COALESCE(l.ms,0) / GREATEST(v.views,1) / 1000)::int AS avg_seconds
                  FROM (SELECT path, COUNT(*)::int AS views FROM site_events WHERE type='view' AND ${W} GROUP BY path) v
                  LEFT JOIN (SELECT path, SUM(ms)::bigint AS ms FROM site_events WHERE type='leave' AND ${W} GROUP BY path) l USING (path)
                  ORDER BY v.views DESC LIMIT 10`, [days]),
      top('click'), top('search'),
    ]);
    const k = kpi.rows[0];
    res.json({
      days,
      kpi: { visitors: k.visitors, views: k.views, avg_seconds: k.visitors ? Math.round(Number(k.total_ms) / 1000 / k.visitors) : 0 },
      daily: daily.rows, devices: devices.rows, os: os.rows, browsers: browsers.rows,
      pages: pages.rows, clicks: clicks.rows, searches: searches.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.get('/pages', async (req, res) => {
  try {
    const day = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.day || '')) ? String(req.query.day) : null;
    const days = [1, 7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 7;
    const cond = (t) => day
      ? `type='${t}' AND to_char(created_at AT TIME ZONE 'Africa/Libreville','YYYY-MM-DD') = $1`
      : `type='${t}' AND ${W}`;
    const r = await pool.query(
      `SELECT v.path, v.views, v.visitors, (COALESCE(l.ms,0) / GREATEST(v.views,1) / 1000)::int AS avg_seconds
       FROM (SELECT path, COUNT(*)::int AS views, COUNT(DISTINCT sid)::int AS visitors
             FROM site_events WHERE ${cond('view')} GROUP BY path) v
       LEFT JOIN (SELECT path, SUM(ms)::bigint AS ms FROM site_events WHERE ${cond('leave')} GROUP BY path) l USING (path)
       ORDER BY v.views DESC LIMIT 50`,
      [day || days]
    );
    res.json({ day, pages: r.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});
router.get('/export', async (req, res) => {
  try {
    const days = [1, 7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 7;
    const esc = (v) => {
      let s = String(v ?? '');
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const line = (a) => a.map(esc).join(';');
    const out = [];

    if (req.query.type === 'events') {
      const r = await pool.query(
        `SELECT to_char(created_at AT TIME ZONE 'Africa/Libreville','YYYY-MM-DD HH24:MI:SS') AS date,
                sid, type, path, label, device, os, browser, ROUND(COALESCE(ms,0)/1000.0)::int AS seconds
         FROM site_events WHERE ${W} ORDER BY created_at DESC LIMIT 50000`, [days]);
      out.push(line(['Date', 'Session', 'Type', 'Page', 'Libellé', 'Appareil', 'Système', 'Navigateur', 'Secondes']));
      r.rows.forEach((x) => out.push(line([x.date, x.sid, x.type, x.path, x.label, x.device, x.os, x.browser, x.seconds])));
    } else {
      const section = (title, head, rows) => {
        out.push('', line([title]), line(head));
        rows.forEach((x) => out.push(line(x)));
      };
      const group = (col) => pool.query(
        `SELECT COALESCE(NULLIF(${col}, ''), 'Inconnu') AS label, COUNT(DISTINCT sid)::int AS n
         FROM site_events WHERE type='view' AND ${W} GROUP BY 1 ORDER BY 2 DESC`, [days]);
      const top = (type) => pool.query(
        `SELECT label, COUNT(*)::int AS n FROM site_events
         WHERE type=$2 AND label <> '' AND ${W} GROUP BY label ORDER BY n DESC LIMIT 200`, [days, type]);
      const [kpi, daily, pages, devices, os, browsers, clicks, searches] = await Promise.all([
        pool.query(`SELECT COUNT(DISTINCT sid) FILTER (WHERE type='view')::int AS visitors,
                           COUNT(*) FILTER (WHERE type='view')::int AS views,
                           COALESCE(SUM(ms) FILTER (WHERE type='leave'),0)::bigint AS total_ms
                    FROM site_events WHERE ${W}`, [days]),
        pool.query(`SELECT to_char(created_at AT TIME ZONE 'Africa/Libreville','YYYY-MM-DD') AS day,
                           COUNT(DISTINCT sid)::int AS visitors, COUNT(*)::int AS views
                    FROM site_events WHERE type='view' AND ${W} GROUP BY 1 ORDER BY 1`, [days]),
        pool.query(`SELECT v.path, v.views, v.visitors, (COALESCE(l.ms,0) / GREATEST(v.views,1) / 1000)::int AS avg_seconds
                    FROM (SELECT path, COUNT(*)::int AS views, COUNT(DISTINCT sid)::int AS visitors FROM site_events WHERE type='view' AND ${W} GROUP BY path) v
                    LEFT JOIN (SELECT path, SUM(ms)::bigint AS ms FROM site_events WHERE type='leave' AND ${W} GROUP BY path) l USING (path)
                    ORDER BY v.views DESC`, [days]),
        group('device'), group('os'), group('browser'), top('click'), top('search'),
      ]);
      const k = kpi.rows[0];
      out.push(line([`Statistiques Gemroot - ${days === 1 ? '24 dernières heures' : days + ' derniers jours'}`]));
      section('Résumé', ['Indicateur', 'Valeur'], [
        ['Visiteurs', k.visitors], ['Pages vues', k.views],
        ['Temps moyen par visite (secondes)', k.visitors ? Math.round(Number(k.total_ms) / 1000 / k.visitors) : 0],
      ]);
      section('Visiteurs par jour', ['Jour', 'Visiteurs', 'Pages vues'], daily.rows.map((x) => [x.day, x.visitors, x.views]));
      section('Pages', ['Page', 'Vues', 'Visiteurs', 'Temps moyen (secondes)'], pages.rows.map((x) => [x.path, x.views, x.visitors, x.avg_seconds]));
      section('Appareils', ['Appareil', 'Visiteurs'], devices.rows.map((x) => [x.label, x.n]));
      section('Systèmes', ['Système', 'Visiteurs'], os.rows.map((x) => [x.label, x.n]));
      section('Navigateurs', ['Navigateur', 'Visiteurs'], browsers.rows.map((x) => [x.label, x.n]));
      section('Clics', ['Élément', 'Clics'], clicks.rows.map((x) => [x.label, x.n]));
      section('Recherches', ['Recherche', 'Fois'], searches.rows.map((x) => [x.label, x.n]));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.send('\ufeff' + out.join('\r\n'));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});
export default router;


