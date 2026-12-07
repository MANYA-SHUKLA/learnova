import type { Request } from 'express';
import { appConfig } from '../config/app.js';
import { corsConfig } from '../config/slices.js';

const WHATSAPP_URL = 'https://wa.me/918005586588?text=hey%20manya';

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function wantsHtml(req: Request): boolean {
  return /text\/html/i.test(req.get('accept') ?? '');
}

export function frontendBase(): string {
  const origin = corsConfig.origins.find((item) => item.length > 0) ?? 'http://localhost:3000';
  return origin.replace(/\/$/, '');
}

function footerHtml(): string {
  const app = frontendBase();
  const year = new Date().getFullYear();
  const prefix = escapeHtml(appConfig.apiPrefix);
  const product = [
    ['Home', `${app}/en`],
    ['Features', `${app}/en/features`],
    ['About', `${app}/en/about`],
    ['Contact', `${app}/en/contact`],
    ['Institution login', `${app}/en/login`],
  ];
  const api = [
    ['Overview', prefix],
    ['Health', `${prefix}/health`],
    ['API docs', '/docs'],
    ['OpenAPI spec', '/openapi.json'],
  ];
  const legal = [
    ['Privacy', `${app}/en/privacy`],
    ['Terms', `${app}/en/terms`],
    ['Security', `${app}/en/security`],
  ];
  const list = (links: readonly (readonly [string, string])[]) =>
    links
      .map(
        ([label, href]) =>
          `<li><a href="${escapeHtml(href)}">${escapeHtml(label)}</a></li>`,
      )
      .join('');

  return `<footer>
    <div class="footer-inner">
      <div class="footer-grid">
        <div>
          <h3>Learnova</h3>
          <p>One connected platform for academic operations, learning, and assessment.</p>
        </div>
        <div>
          <h3>Product</h3>
          <ul>${list(product)}</ul>
        </div>
        <div>
          <h3>API</h3>
          <ul>${list(api)}</ul>
        </div>
        <div>
          <h3>Legal</h3>
          <ul>${list(legal)}</ul>
        </div>
      </div>
      <div class="footer-bar">
        <p>© ${year} Learnova. All rights reserved.</p>
        <p>Made with <span class="heart" aria-hidden="true">♥</span> by <a href="${WHATSAPP_URL}">Manya Shukla</a> · ${year} · SOE JNU Minor Project</p>
      </div>
    </div>
  </footer>`;
}

export function pageDocument(title: string, main: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root {
      color-scheme: light;
      --ink: #14243a;
      --muted: #5c6b7e;
      --line: #e4e0d6;
      --paper: #f7f4ee;
      --card: #fffdf8;
      --accent: #1f6b4a;
      --down: #9f2d2d;
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; min-height: 100%; }
    body {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      background: var(--paper);
      color: var(--ink);
      font: 16px/1.5 Georgia, "Iowan Old Style", Palatino, serif;
    }
    a { color: inherit; }
    main {
      width: min(760px, calc(100% - 2.5rem));
      margin: 0 auto;
      padding: 3.5rem 0 4rem;
      flex: 1;
    }
    .mark {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2rem;
      height: 2rem;
      border-radius: 0.45rem;
      background: var(--ink);
      color: #fff;
      font: 700 0.68rem/1 ui-sans-serif, system-ui, sans-serif;
      letter-spacing: 0.02em;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 0.7rem;
      margin: 0 0 2.5rem;
      font: 600 0.95rem/1 ui-sans-serif, system-ui, sans-serif;
      text-decoration: none;
    }
    h1 {
      margin: 0 0 0.75rem;
      font-size: clamp(2rem, 4vw, 2.75rem);
      font-weight: 500;
      letter-spacing: -0.03em;
      line-height: 1.1;
    }
    .lede {
      margin: 0 0 2rem;
      max-width: 40rem;
      color: var(--muted);
      font-size: 1.125rem;
    }
    section { margin-top: 2.25rem; }
    h2 {
      margin: 0 0 0.85rem;
      font: 600 0.78rem/1 ui-sans-serif, system-ui, sans-serif;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--muted);
    }
    .card {
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: 1rem;
      padding: 0.4rem 1.15rem;
    }
    ul.checks { list-style: none; margin: 0; padding: 0; }
    ul.checks li {
      display: block;
      padding: 0.95rem 0;
      border-top: 1px solid var(--line);
    }
    ul.checks li:first-child { border-top: 0; }
    ul.checks a {
      font: 600 1rem/1.2 ui-sans-serif, system-ui, sans-serif;
      text-decoration: none;
    }
    ul.checks a:hover { text-decoration: underline; }
    code {
      display: block;
      margin-top: 0.2rem;
      color: var(--accent);
      font: 0.86rem/1.4 ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    ul.checks p { margin: 0.15rem 0 0; color: var(--muted); }
    .note { margin: 1.5rem 0 0; color: var(--muted); }
    .note a { color: var(--ink); }
    .rows { list-style: none; margin: 0; padding: 0; }
    .rows li {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.8rem 0;
      border-top: 1px solid var(--line);
      font: 0.98rem/1.3 ui-sans-serif, system-ui, sans-serif;
    }
    .rows li:first-child { border-top: 0; }
    .rows span:first-child { color: var(--muted); }
    .rows strong { font-weight: 600; text-align: right; }
    .pill {
      display: inline-block;
      min-width: 2.6rem;
      padding: 0.12rem 0.5rem;
      border-radius: 999px;
      font: 600 0.75rem/1.4 ui-sans-serif, system-ui, sans-serif;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      text-align: center;
    }
    .pill.up { background: #e5f4ec; color: var(--accent); }
    .pill.down { background: #f8e6e6; color: var(--down); }
    table {
      width: 100%;
      border-collapse: collapse;
      font: 0.92rem/1.3 ui-sans-serif, system-ui, sans-serif;
    }
    th, td { padding: 0.7rem 0.4rem; text-align: right; border-top: 1px solid var(--line); }
    th:first-child, td:first-child { text-align: left; }
    th {
      font-size: 0.75rem;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--muted);
      font-weight: 600;
    }
    td.warn { color: var(--down); font-weight: 600; }
    .meta {
      margin: 1.75rem 0 0;
      color: var(--muted);
      font: 0.82rem/1.4 ui-sans-serif, system-ui, sans-serif;
    }
    footer {
      background: #14243a;
      color: #fff;
      font: 0.92rem/1.45 ui-sans-serif, system-ui, sans-serif;
    }
    .footer-inner {
      width: min(960px, calc(100% - 2.5rem));
      margin: 0 auto;
      padding: 2.25rem 0 1.4rem;
    }
    .footer-grid { display: grid; gap: 1.5rem; }
    @media (min-width: 720px) {
      .footer-grid { grid-template-columns: 1.4fr 1fr 1fr 1fr; gap: 2rem; }
    }
    footer h3 {
      margin: 0 0 0.55rem;
      font-size: 0.82rem;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    footer p { margin: 0; color: rgba(255,255,255,0.72); }
    footer ul { list-style: none; margin: 0; padding: 0; }
    footer li { margin: 0.35rem 0; }
    footer a { color: rgba(255,255,255,0.78); text-decoration: none; }
    footer a:hover { color: #fff; }
    .footer-bar {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 0.6rem 1.5rem;
      margin-top: 1.5rem;
      padding-top: 1rem;
      border-top: 1px solid rgba(255,255,255,0.15);
      color: rgba(255,255,255,0.7);
    }
    .heart { color: #fb7185; }
  </style>
</head>
<body>
${main}
${footerHtml()}
</body>
</html>`;
}
