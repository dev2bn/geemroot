import { Router } from 'express';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType, BorderStyle, Footer, PageNumber, VerticalAlign } from 'docx';
import pool from '../db.js';

const router = Router();
router.use((req, res, next) => {
  if (!process.env.ADMIN_KEY || req.headers['x-admin-key'] !== process.env.ADMIN_KEY) {
    return res.status(401).json({ error: 'Non autorisé' });
  }
  next();
});

const W = 'created_at >= now() - make_interval(days => $1)';
const C = { deep: '232B12', brand: '4F5C25', lime: 'D7E36B', soft: 'ECEEDD', line: 'E3E6D6', mute: '5F6750', ink: '1B2210', zebra: 'F7F8F0' };
const MIME = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const dur = (s) => {
  s = Math.round(s || 0);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
};
const pretty = (p) => {
  if (!p || p === '/') return 'Accueil';
  try { return decodeURI(p); } catch (e) { return p; }
};
const bar = (v, max) => '█'.repeat(Math.round((v / Math.max(1, max)) * 18));
const share = (rows) => {
  const t = rows.reduce((a, r) => a + r.n, 0) || 1;
  return rows.map((r) => [r.label, r.n, r.n / t]);
};

async function load(days) {
  const group = (col) => pool.query(
    `SELECT COALESCE(NULLIF(${col}, ''), 'Inconnu') AS label, COUNT(DISTINCT sid)::int AS n
     FROM site_events WHERE type='view' AND ${W} GROUP BY 1 ORDER BY 2 DESC LIMIT 20`, [days]);
  const top = (type) => pool.query(
    `SELECT label, COUNT(*)::int AS n FROM site_events
     WHERE type=$2 AND label <> '' AND ${W} GROUP BY label ORDER BY n DESC LIMIT 30`, [days, type]);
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
                ORDER BY v.views DESC LIMIT 30`, [days]),
    group('device'), group('os'), group('browser'), top('click'), top('search'),
  ]);
  const k = kpi.rows[0];
  return {
    days,
    period: days === 1 ? '24 dernières heures' : `${days} derniers jours`,
    generated: new Date().toLocaleString('fr-FR', { timeZone: 'Africa/Libreville' }),
    kpi: { visitors: k.visitors, views: k.views, avg: k.visitors ? Math.round(Number(k.total_ms) / 1000 / k.visitors) : 0 },
    daily: daily.rows, pages: pages.rows,
    devices: devices.rows, os: os.rows, browsers: browsers.rows,
    clicks: clicks.rows, searches: searches.rows,
  };
}

/* ============================ EXCEL ============================ */
async function buildXlsx(d, eventsRows) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Gemroot';
  wb.created = new Date();
  const fill = (hex) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + hex } });
  const thin = { style: 'thin', color: { argb: 'FF' + C.line } };
  const border = { top: thin, left: thin, bottom: thin, right: thin };

  const sheet = (name, title, widths, frozen) => {
    const ws = wb.addWorksheet(name, {
      views: [{ showGridLines: false, ...(frozen ? { state: 'frozen', ySplit: frozen } : {}) }],
      pageSetup: { orientation: 'portrait', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });
    ws.columns = widths.map((w) => ({ width: w }));
    const n = widths.length;
    ws.mergeCells(1, 1, 1, n);
    const t = ws.getCell(1, 1);
    t.value = title;
    t.font = { name: 'Georgia', size: 20, color: { argb: 'FFFFFFFF' } };
    t.fill = fill(C.deep);
    t.alignment = { vertical: 'middle', indent: 1 };
    ws.getRow(1).height = 40;
    ws.mergeCells(2, 1, 2, n);
    const s = ws.getCell(2, 1);
    s.value = `Gemroot · ${d.period} · généré le ${d.generated}`;
    s.font = { size: 10, italic: true, color: { argb: 'FF' + C.mute } };
    s.fill = fill(C.soft);
    s.alignment = { vertical: 'middle', indent: 1 };
    ws.getRow(2).height = 22;
    return ws;
  };
  const section = (ws, r, title, n) => {
    for (let i = 1; i <= n; i++) ws.getCell(r, i).border = { bottom: { style: 'medium', color: { argb: 'FF' + C.lime } } };
    const c = ws.getCell(r, 1);
    c.value = title;
    c.font = { bold: true, size: 13, color: { argb: 'FF' + C.brand } };
    c.alignment = { vertical: 'bottom' };
    ws.getRow(r).height = 28;
    return r + 1;
  };
  const put = (ws, r, head, rows, right = [], fmts = {}) => {
    head.forEach((h, i) => {
      const c = ws.getCell(r, i + 1);
      c.value = h;
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = fill(C.brand);
      c.border = border;
      c.alignment = { vertical: 'middle', horizontal: right.includes(i) ? 'right' : 'left', indent: 1 };
    });
    ws.getRow(r).height = 24;
    const data = rows.length ? rows : [['Aucune donnée']];
    data.forEach((row, j) => {
      row.forEach((v, i) => {
        const c = ws.getCell(r + 1 + j, i + 1);
        c.value = v;
        c.border = border;
        c.fill = fill(j % 2 ? C.zebra : 'FFFFFF');
        c.font = { color: { argb: 'FF' + C.ink } };
        if (fmts[i]) c.numFmt = fmts[i];
        c.alignment = { vertical: 'middle', horizontal: right.includes(i) ? 'right' : 'left', indent: 1 };
      });
      ws.getRow(r + 1 + j).height = 21;
    });
    return r + data.length + 2;
  };

  if (eventsRows) {
    const ws = sheet('Détail', 'Détail des événements', [20, 22, 10, 34, 30, 14, 12, 14, 11], 4);
    const heads = ['Date', 'Session', 'Type', 'Page', 'Libellé', 'Appareil', 'Système', 'Navigateur', 'Secondes'];
    heads.forEach((h, i) => {
      const c = ws.getCell(4, i + 1);
      c.value = h;
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = fill(C.brand);
      c.alignment = { vertical: 'middle', indent: 1 };
    });
    ws.getRow(4).height = 24;
    eventsRows.forEach((x, j) => {
      ws.getRow(5 + j).values = [x.date, x.sid, x.type, x.path, x.label, x.device, x.os, x.browser, x.seconds];
    });
    ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: heads.length } };
    return wb.xlsx.writeBuffer();
  }

  let ws = sheet('Résumé', 'Statistiques du site', [34, 16, 16, 26]);
  let r = section(ws, 4, 'Indicateurs clés', 4);
  r = put(ws, r, ['Indicateur', 'Valeur'], [['Visiteurs', d.kpi.visitors], ['Pages vues', d.kpi.views], ['Temps moyen par visite', dur(d.kpi.avg)]], [1]);
  r = section(ws, r, 'Visiteurs par jour', 4);
  const max = Math.max(1, ...d.daily.map((x) => x.visitors));
  const start = r;
  r = put(ws, r, ['Jour', 'Visiteurs', 'Pages vues', 'Tendance'], d.daily.map((x) => [x.day, x.visitors, x.views, bar(x.visitors, max)]), [1, 2]);
  d.daily.forEach((_, j) => { ws.getCell(start + 1 + j, 4).font = { color: { argb: 'FF' + C.brand } }; });

  ws = sheet('Pages', 'Pages les plus vues', [52, 12, 14, 20]);
  r = section(ws, 4, 'Pages', 4);
  put(ws, r, ['Page', 'Vues', 'Visiteurs', 'Temps moyen'], d.pages.map((p) => [pretty(p.path), p.views, p.visitors, dur(p.avg_seconds)]), [1, 2, 3]);

  ws = sheet('Audience', 'Audience', [32, 14, 12]);
  r = 4;
  [['Appareils', d.devices], ['Systèmes', d.os], ['Navigateurs', d.browsers]].forEach(([t, rows]) => {
    r = section(ws, r, t, 3);
    r = put(ws, r, [t.slice(0, -1) === 'Système' ? 'Système' : t.slice(0, -1), 'Visiteurs', 'Part'], share(rows), [1, 2], { 2: '0%' });
  });

  ws = sheet('Comportement', 'Clics et recherches', [52, 14]);
  r = section(ws, 4, 'Clics les plus fréquents', 2);
  r = put(ws, r, ['Élément', 'Clics'], d.clicks.map((x) => [x.label, x.n]), [1]);
  r = section(ws, r, 'Recherches des visiteurs', 2);
  put(ws, r, ['Recherche', 'Fois'], d.searches.map((x) => [x.label, x.n]), [1]);

  return wb.xlsx.writeBuffer();
}

/* ============================== PDF ============================== */
function buildPdf(d) {
  const doc = new PDFDocument({ size: 'A4', margins: { top: 44, left: 44, right: 44, bottom: 0 }, bufferPages: true, info: { Title: 'Statistiques Gemroot', Author: 'Gemroot' } });
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  doc.on('error', (e) => console.error('PDF', e));
  const done = new Promise((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));
  const L = 44;
  const PW = doc.page.width;
  const PH = doc.page.height;
  const Wd = PW - 88;
  const hex = (k) => '#' + C[k];

  // bannière
  doc.rect(0, 0, PW, 118).fill(hex('deep'));
  doc.circle(L + 5, 49, 5).fill(hex('lime'));
  doc.fillColor('#FFFFFF').font('Times-Roman').fontSize(28).text('Gemroot', L + 20, 33, { lineBreak: false });
  doc.fillColor(hex('lime')).font('Helvetica-Bold').fontSize(11).text('STATISTIQUES DU SITE', L, 74, { lineBreak: false, characterSpacing: 1.5 });
  doc.fillColor('#C9CFB0').font('Helvetica').fontSize(9).text(`${d.period}  ·  généré le ${d.generated}`, L, 92, { lineBreak: false });

  // cartes
  const cw = (Wd - 24) / 3;
  [['VISITEURS', String(d.kpi.visitors)], ['PAGES VUES', String(d.kpi.views)], ['TEMPS MOYEN PAR VISITE', dur(d.kpi.avg)]].forEach(([l, v], i) => {
    const x = L + i * (cw + 12);
    doc.roundedRect(x, 140, cw, 66, 10).fillAndStroke(hex('zebra'), hex('line'));
    doc.fillColor(hex('mute')).font('Helvetica-Bold').fontSize(7.5).text(l, x + 14, 154, { lineBreak: false, characterSpacing: 0.8 });
    doc.fillColor(hex('deep')).font('Times-Roman').fontSize(i === 2 ? 20 : 26).text(v, x + 14, 168, { lineBreak: false });
  });
  doc.y = 232;

  const ensure = (h) => { if (doc.y + h > PH - 64) { doc.addPage(); doc.y = 44; } };
  const section = (title) => {
    ensure(70);
    const y = doc.y;
    doc.fillColor(hex('deep')).font('Helvetica-Bold').fontSize(12.5).text(title, L, y, { lineBreak: false });
    doc.moveTo(L, y + 19).lineTo(L + 36, y + 19).lineWidth(2.5).strokeColor(hex('lime')).stroke();
    doc.y = y + 30;
  };
  const note = (t) => {
    doc.fillColor(hex('mute')).font('Helvetica-Oblique').fontSize(9.5).text(t, L, doc.y, { lineBreak: false });
    doc.y += 26;
  };
  const table = (fr, head, rows, right = []) => {
    if (!rows.length) return note('Aucune donnée sur cette période.');
    const w = fr.map((f) => f * Wd);
    const rh = 23;
    let y = doc.y;
    const drawHead = () => {
      doc.rect(L, y, Wd, rh).fill(hex('brand'));
      let x = L;
      head.forEach((h, i) => {
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5).text(h, x + 9, y + 7.5, { width: w[i] - 18, height: 12, ellipsis: true, align: right.includes(i) ? 'right' : 'left' });
        x += w[i];
      });
      y += rh;
    };
    if (y + rh * 2 > PH - 64) { doc.addPage(); y = 44; }
    drawHead();
    rows.forEach((row, j) => {
      if (y + rh > PH - 64) { doc.addPage(); y = 44; drawHead(); }
      if (j % 2 === 0) doc.rect(L, y, Wd, rh).fill(hex('zebra'));
      doc.moveTo(L, y + rh).lineTo(L + Wd, y + rh).lineWidth(0.5).strokeColor(hex('line')).stroke();
      let x = L;
      row.forEach((v, i) => {
        doc.fillColor(hex('ink')).font('Helvetica').fontSize(9.5).text(String(v), x + 9, y + 7, { width: w[i] - 18, height: 12, ellipsis: true, align: right.includes(i) ? 'right' : 'left' });
        x += w[i];
      });
      y += rh;
    });
    doc.y = y + 22;
  };
  const chart = (rows) => {
    if (!rows.length) return note('Aucune visite sur cette période.');
    const h = 112;
    ensure(h + 50);
    const y0 = doc.y + 14;
    const n = rows.length;
    const slot = Wd / n;
    const bw = Math.min(28, slot * 0.72);
    const max = Math.max(1, ...rows.map((r) => r.visitors));
    const step = Math.ceil(n / 14);
    rows.forEach((r, i) => {
      const x = L + slot * i + (slot - bw) / 2;
      doc.roundedRect(x, y0, bw, h, 3).fill(hex('soft'));
      const bh = r.visitors ? Math.max(4, (r.visitors / max) * h) : 0;
      if (bh) doc.roundedRect(x, y0 + h - bh, bw, bh, 3).fill(hex('brand'));
      if (i % step === 0) doc.fillColor(hex('mute')).font('Helvetica').fontSize(7).text(`${r.day.slice(8)}/${r.day.slice(5, 7)}`, x - 10, y0 + h + 6, { width: bw + 20, align: 'center', lineBreak: false });
      if (n <= 16 && r.visitors) doc.fillColor(hex('deep')).font('Helvetica-Bold').fontSize(8).text(String(r.visitors), x - 10, y0 - 12, { width: bw + 20, align: 'center', lineBreak: false });
    });
    doc.y = y0 + h + 30;
  };
  const pct = (v) => `${Math.round(v * 100)} %`;

  section('Visiteurs par jour');
  chart(d.daily);
  section('Pages les plus vues');
  table([0.5, 0.14, 0.17, 0.19], ['Page', 'Vues', 'Visiteurs', 'Temps moyen'], d.pages.map((p) => [pretty(p.path), p.views, p.visitors, dur(p.avg_seconds)]), [1, 2, 3]);
  [['Appareils', d.devices], ['Systèmes', d.os], ['Navigateurs', d.browsers]].forEach(([t, rows]) => {
    section(t);
    table([0.6, 0.2, 0.2], [t.slice(0, -1), 'Visiteurs', 'Part'], share(rows).map(([a, b, c]) => [a, b, pct(c)]), [1, 2]);
  });
  section('Clics les plus fréquents');
  table([0.82, 0.18], ['Élément', 'Clics'], d.clicks.map((x) => [x.label, x.n]), [1]);
  section('Recherches des visiteurs');
  table([0.82, 0.18], ['Recherche', 'Fois'], d.searches.map((x) => [x.label, x.n]), [1]);

  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(i);
    doc.moveTo(L, PH - 44).lineTo(L + Wd, PH - 44).lineWidth(0.5).strokeColor(hex('line')).stroke();
    doc.fillColor(hex('mute')).font('Helvetica').fontSize(8).text(`Gemroot  ·  Statistiques  ·  Page ${i + 1} / ${range.count}`, L, PH - 34, { width: Wd, align: 'center', lineBreak: false });
  }
  doc.end();
  return done;
}

/* ============================= WORD ============================= */
async function buildDocx(d) {
  const DX = 9900;
  const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const thin = { style: BorderStyle.SINGLE, size: 4, color: C.line };
  const TB = { top: thin, bottom: thin, left: thin, right: thin, insideHorizontal: thin, insideVertical: thin };
  const gap = { style: BorderStyle.SINGLE, size: 24, color: 'FFFFFF' };

  const cell = (text, w, o = {}) => new TableCell({
    width: { size: w, type: WidthType.DXA },
    margins: { top: 80, bottom: 80, left: 130, right: 130 },
    verticalAlign: VerticalAlign.CENTER,
    shading: o.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: o.fill } : undefined,
    children: [new Paragraph({
      alignment: o.right ? AlignmentType.RIGHT : AlignmentType.LEFT,
      children: [new TextRun({ text: String(text), bold: !!o.bold, color: o.color || C.ink, size: o.size || 19 })],
    })],
  });
  const heading = (t) => new Paragraph({
    spacing: { before: 360, after: 140 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: C.lime, space: 4 } },
    children: [new TextRun({ text: t, bold: true, size: 26, color: C.deep })],
  });
  const spacer = () => new Paragraph({ spacing: { after: 80 }, children: [] });
  const empty = () => new Paragraph({ children: [new TextRun({ text: 'Aucune donnée sur cette période.', italics: true, color: C.mute })] });
  const tbl = (fr, head, rows, right = [], colors = {}) => {
    const w = fr.map((f) => Math.round(f * DX));
    return new Table({
      width: { size: DX, type: WidthType.DXA },
      columnWidths: w,
      borders: TB,
      rows: [
        new TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, w[i], { fill: C.brand, color: 'FFFFFF', bold: true, right: right.includes(i), size: 18 })) }),
        ...rows.map((r, j) => new TableRow({
          cantSplit: true,
          children: r.map((v, i) => cell(v, w[i], { fill: j % 2 ? C.zebra : 'FFFFFF', right: right.includes(i), color: colors[i] || C.ink })),
        })),
      ],
    });
  };
  const block = (title, fr, head, rows, right, colors) => (rows.length
    ? [heading(title), tbl(fr, head, rows, right, colors), spacer()]
    : [heading(title), empty(), spacer()]);
  const pct = (v) => `${Math.round(v * 100)} %`;

  const banner = new Table({
    width: { size: DX, type: WidthType.DXA },
    columnWidths: [DX],
    borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
    rows: [new TableRow({
      children: [new TableCell({
        width: { size: DX, type: WidthType.DXA },
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.deep },
        margins: { top: 260, bottom: 260, left: 340, right: 340 },
        children: [
          new Paragraph({ children: [new TextRun({ text: '● ', color: C.lime, size: 28 }), new TextRun({ text: 'Gemroot', font: 'Georgia', size: 56, color: 'FFFFFF' })] }),
          new Paragraph({ spacing: { before: 60 }, children: [new TextRun({ text: 'STATISTIQUES DU SITE', bold: true, size: 22, color: C.lime, characterSpacing: 30 })] }),
          new Paragraph({ spacing: { before: 40 }, children: [new TextRun({ text: `${d.period}  ·  généré le ${d.generated}`, size: 18, color: 'C9CFB0' })] }),
        ],
      })],
    })],
  });

  const kw = Math.floor(DX / 3);
  const kcell = (label, value) => new TableCell({
    width: { size: kw, type: WidthType.DXA },
    shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.soft },
    margins: { top: 160, bottom: 160, left: 200, right: 200 },
    borders: { top: gap, bottom: gap, left: gap, right: gap },
    children: [
      new Paragraph({ children: [new TextRun({ text: label, bold: true, size: 15, color: C.mute, characterSpacing: 15 })] }),
      new Paragraph({ spacing: { before: 60 }, children: [new TextRun({ text: String(value), font: 'Georgia', size: 44, color: C.deep })] }),
    ],
  });
  const kpis = new Table({
    width: { size: DX, type: WidthType.DXA },
    columnWidths: [kw, kw, kw],
    borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
    rows: [new TableRow({ children: [kcell('VISITEURS', d.kpi.visitors), kcell('PAGES VUES', d.kpi.views), kcell('TEMPS MOYEN PAR VISITE', dur(d.kpi.avg))] })],
  });

  const max = Math.max(1, ...d.daily.map((x) => x.visitors));
  const children = [
    banner, spacer(), kpis,
    ...block('Visiteurs par jour', [0.2, 0.15, 0.15, 0.5], ['Jour', 'Visiteurs', 'Pages vues', 'Tendance'], d.daily.map((x) => [x.day, x.visitors, x.views, bar(x.visitors, max)]), [1, 2], { 3: C.brand }),
    ...block('Pages les plus vues', [0.5, 0.14, 0.17, 0.19], ['Page', 'Vues', 'Visiteurs', 'Temps moyen'], d.pages.map((p) => [pretty(p.path), p.views, p.visitors, dur(p.avg_seconds)]), [1, 2, 3]),
    ...[['Appareils', d.devices], ['Systèmes', d.os], ['Navigateurs', d.browsers]].flatMap(([t, rows]) =>
      block(t, [0.6, 0.2, 0.2], [t.slice(0, -1), 'Visiteurs', 'Part'], share(rows).map(([a, b, c]) => [a, b, pct(c)]), [1, 2])),
    ...block('Clics les plus fréquents', [0.82, 0.18], ['Élément', 'Clics'], d.clicks.map((x) => [x.label, x.n]), [1]),
    ...block('Recherches des visiteurs', [0.82, 0.18], ['Recherche', 'Fois'], d.searches.map((x) => [x.label, x.n]), [1]),
  ];

  const doc = new Document({
    creator: 'Gemroot',
    title: 'Statistiques Gemroot',
    styles: { default: { document: { run: { font: 'Calibri', size: 21, color: C.ink } } } },
    sections: [{
      properties: { page: { margin: { top: 700, bottom: 900, left: 1000, right: 1000 } } },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ children: ['Gemroot  ·  Statistiques  ·  Page ', PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES], size: 16, color: C.mute })],
          })],
        }),
      },
      children,
    }],
  });
  return Packer.toBuffer(doc);
}

/* ============================ ROUTE ============================ */
router.get('/', async (req, res, next) => {
  const fmt = ['xlsx', 'pdf', 'docx'].includes(req.query.format) ? req.query.format : null;
  if (!fmt) return next(); // csv : ancienne route
  try {
    const days = [1, 7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 7;
    const events = req.query.type === 'events';
    if (events && fmt !== 'xlsx') return res.status(400).json({ error: 'Le détail est disponible en Excel et CSV' });
    const d = await load(days);
    let buf;
    if (fmt === 'xlsx') {
      let rows = null;
      if (events) {
        rows = (await pool.query(
          `SELECT to_char(created_at AT TIME ZONE 'Africa/Libreville','YYYY-MM-DD HH24:MI:SS') AS date,
                  sid, type, path, label, device, os, browser, ROUND(COALESCE(ms,0)/1000.0)::int AS seconds
           FROM site_events WHERE ${W} ORDER BY created_at DESC LIMIT 50000`, [days])).rows;
      }
      buf = Buffer.from(await buildXlsx(d, rows));
    } else if (fmt === 'pdf') {
      buf = await buildPdf(d);
    } else {
      buf = Buffer.from(await buildDocx(d));
    }
    if (!buf || !buf.length) throw new Error('Fichier vide: ' + fmt);
    res.setHeader('Content-Length', buf.length);
    res.setHeader('Content-Type', MIME[fmt]);
    res.setHeader('Content-Disposition', `attachment; filename="statistiques-gemroot-${days}j.${fmt}"`);
    res.send(buf);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export default router;



