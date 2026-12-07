import type { Request, Response } from 'express';
import { appConfig } from '../config/app.js';
import { escapeHtml, frontendBase, pageDocument } from './html.js';

export function renderApiHomePage(): string {
  const app = frontendBase();
  const prefix = escapeHtml(appConfig.apiPrefix);

  const checks = [
    ['Health', `${prefix}/health`, 'Whether the API, database, and Redis are up.'],
    ['Liveness', `${prefix}/live`, 'Whether this process is running.'],
    ['Readiness', `${prefix}/ready`, 'Whether it is ready to take traffic.'],
    ['Version', `${prefix}/version`, 'Service name, version, and runtime.'],
  ] as const;

  const checkItems = checks
    .map(
      ([label, href, detail]) => `
        <li>
          <a href="${href}">${escapeHtml(label)}</a>
          <code>${escapeHtml(href)}</code>
          <p>${escapeHtml(detail)}</p>
        </li>`,
    )
    .join('');

  const main = `<main>
    <a class="brand" href="${prefix}"><span class="mark">LN</span> Learnova</a>
    <h1>This address is the API, not a page.</h1>
    <p class="lede">
      <code style="display:inline;color:var(--accent)">${prefix}</code>
      is the prefix every API route hangs from. Opening it on its own does not
      load a resource, which is why the server used to answer with a route-not-found error.
    </p>
    <section>
      <h2>Open one of these</h2>
      <div class="card">
        <ul class="checks">${checkItems}</ul>
      </div>
      <p class="note">
        The web app is at <a href="${escapeHtml(app)}/en">${escapeHtml(app)}</a>.
        Full request and response shapes are in the <a href="/docs">API docs</a>.
      </p>
    </section>
  </main>`;

  return pageDocument(appConfig.name, main);
}

export function apiHomeHandler(_req: Request, res: Response): void {
  res.status(200).type('html').send(renderApiHomePage());
}
