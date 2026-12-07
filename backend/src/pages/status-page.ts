import type { MongoMetrics } from '../database/mongo/connection.js';
import { appConfig } from '../config/app.js';
import { escapeHtml, pageDocument } from './html.js';

interface PageMeta {
  requestId?: string;
  timestamp: string;
}

interface QueueCounts {
  waiting: number;
  active: number;
  failed: number;
  delayed: number;
}

export interface HealthView {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  commit: string;
  environment: string;
  uptime: number;
  memory: {
    rss: number;
    heapTotal: number;
    heapUsed: number;
    external: number;
    arrayBuffers: number;
    systemFree: number;
    systemTotal: number;
  };
  cpu: {
    loadAverage: number[];
    cores: number;
    usagePercentEstimate: number | null;
  };
  checks: {
    database: string;
    mongo: string;
    redis: string;
    storage: string;
    mail: string;
    queue: Record<string, QueueCounts> | 'unavailable';
  };
  drivers: {
    storage: string;
    mail: string;
  };
}

function brand(): string {
  return `<a class="brand" href="${escapeHtml(appConfig.apiPrefix)}"><span class="mark">LN</span> Learnova</a>`;
}

function formatBytes(bytes: number): string {
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  const mb = bytes / 1024 ** 2;
  if (mb >= 10) return `${Math.round(mb)} MB`;
  return `${mb.toFixed(1)} MB`;
}

function formatUptime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} hr`);
  if (minutes > 0 || hours > 0) parts.push(`${minutes} min`);
  parts.push(`${secs} sec`);
  return parts.join(' ');
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function pill(value: string): string {
  const up = value === 'up' || value === 'ok';
  return `<span class="pill ${up ? 'up' : 'down'}">${escapeHtml(value)}</span>`;
}

function row(label: string, value: string): string {
  return `<li><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></li>`;
}

function metaLine(meta: PageMeta): string {
  const when = formatWhen(meta.timestamp);
  const id = meta.requestId ? `Request ${meta.requestId}` : '';
  return `<p class="meta">${escapeHtml([when, 'IST', id].filter(Boolean).join(' · '))}</p>`;
}

function queueTable(queues: Record<string, QueueCounts> | 'unavailable'): string {
  if (queues === 'unavailable') {
    return '<p class="note">Queue counts are unavailable.</p>';
  }
  const rows = Object.entries(queues)
    .map(([name, counts]) => {
      const failedClass = counts.failed > 0 ? ' class="warn"' : '';
      return `<tr>
        <td>${escapeHtml(name)}</td>
        <td>${counts.waiting}</td>
        <td>${counts.active}</td>
        <td${failedClass}>${counts.failed}</td>
        <td>${counts.delayed}</td>
      </tr>`;
    })
    .join('');
  return `<table>
    <thead>
      <tr><th>Queue</th><th>Waiting</th><th>Active</th><th>Failed</th><th>Delayed</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>`;
}

export function renderHealthPage(data: HealthView, meta: PageMeta): string {
  const healthy = data.status === 'ok';
  const failed = data.checks.queue === 'unavailable'
    ? 0
    : Object.values(data.checks.queue).reduce((sum, counts) => sum + counts.failed, 0);
  const lede = healthy
    ? 'Database, cache, storage, and mail are responding.'
    : 'One or more dependencies are down. The rows below show which ones.';
  const failedNote =
    failed > 0
      ? `<p class="note">${failed} failed job${failed === 1 ? '' : 's'} ${failed === 1 ? 'is' : 'are'} still in the queues.</p>`
      : '';

  const checks = [
    ['Database', data.checks.database],
    ['Mongo', data.checks.mongo],
    ['Redis', data.checks.redis],
    ['Storage', data.checks.storage],
    ['Mail', data.checks.mail],
  ] as const;

  const load = data.cpu.loadAverage.map((value) => value.toFixed(2)).join(', ');
  const usage =
    data.cpu.usagePercentEstimate === null
      ? 'n/a'
      : `${data.cpu.usagePercentEstimate.toFixed(1)}%`;

  const main = `<main>
    ${brand()}
    <h1>${healthy ? 'The API is healthy' : 'The API is degraded'}</h1>
    <p class="lede">${escapeHtml(lede)}</p>
    <section>
      <h2>Service</h2>
      <div class="card"><ul class="rows">
        ${row('Name', data.service)}
        ${row('Version', data.version)}
        ${row('Environment', data.environment)}
        ${row('Uptime', formatUptime(data.uptime))}
        ${row('Commit', data.commit)}
      </ul></div>
    </section>
    <section>
      <h2>Checks</h2>
      <div class="card"><ul class="rows">
        ${checks
          .map(
            ([label, value]) =>
              `<li><span>${escapeHtml(label)}</span>${pill(value)}</li>`,
          )
          .join('')}
      </ul></div>
    </section>
    <section>
      <h2>Queues</h2>
      <div class="card">${queueTable(data.checks.queue)}</div>
      ${failedNote}
    </section>
    <section>
      <h2>Memory</h2>
      <div class="card"><ul class="rows">
        ${row('Process', formatBytes(data.memory.rss))}
        ${row('Heap used', `${formatBytes(data.memory.heapUsed)} of ${formatBytes(data.memory.heapTotal)}`)}
        ${row('External', formatBytes(data.memory.external))}
        ${row('System free', `${formatBytes(data.memory.systemFree)} of ${formatBytes(data.memory.systemTotal)}`)}
      </ul></div>
    </section>
    <section>
      <h2>CPU</h2>
      <div class="card"><ul class="rows">
        ${row('Cores', String(data.cpu.cores))}
        ${row('Load average', load)}
        ${row('Estimated use', usage)}
      </ul></div>
    </section>
    <section>
      <h2>Drivers</h2>
      <div class="card"><ul class="rows">
        ${row('Storage', data.drivers.storage)}
        ${row('Mail', data.drivers.mail)}
      </ul></div>
    </section>
    ${metaLine(meta)}
  </main>`;

  return pageDocument('API health · Learnova', main);
}

export function renderLivenessPage(
  data: { alive: boolean; databaseLive: boolean; redis: string },
  meta: PageMeta,
): string {
  const main = `<main>
    ${brand()}
    <h1>${data.alive ? 'The process is alive' : 'The process is not alive'}</h1>
    <p class="lede">This only says the API process is running. Readiness also checks the database, Redis, and storage.</p>
    <section>
      <h2>Liveness</h2>
      <div class="card"><ul class="rows">
        <li><span>Process</span>${pill(data.alive ? 'up' : 'down')}</li>
        <li><span>Database connection</span>${pill(data.databaseLive ? 'up' : 'down')}</li>
        ${row('Redis client', data.redis)}
      </ul></div>
    </section>
    ${metaLine(meta)}
  </main>`;
  return pageDocument('Liveness · Learnova', main);
}

export function renderReadinessPage(
  data: { ready: boolean; database: boolean; redis: boolean; storage: boolean },
  meta: PageMeta,
): string {
  const main = `<main>
    ${brand()}
    <h1>${data.ready ? 'The API is ready' : 'The API is not ready'}</h1>
    <p class="lede">Ready means the database, Redis, and storage can all be used.</p>
    <section>
      <h2>Readiness</h2>
      <div class="card"><ul class="rows">
        <li><span>Overall</span>${pill(data.ready ? 'up' : 'down')}</li>
        <li><span>Database</span>${pill(data.database ? 'up' : 'down')}</li>
        <li><span>Redis</span>${pill(data.redis ? 'up' : 'down')}</li>
        <li><span>Storage</span>${pill(data.storage ? 'up' : 'down')}</li>
      </ul></div>
    </section>
    ${metaLine(meta)}
  </main>`;
  return pageDocument('Readiness · Learnova', main);
}

const MONGO_STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'] as const;

export function renderVersionPage(
  data: {
    service: string;
    version: string;
    commit: string;
    environment: string;
    node: string;
    mongo: MongoMetrics;
  },
  meta: PageMeta,
): string {
  const state = MONGO_STATES[data.mongo.readyState] ?? String(data.mongo.readyState);
  const main = `<main>
    ${brand()}
    <h1>${escapeHtml(data.service)} ${escapeHtml(data.version)}</h1>
    <p class="lede">Build and runtime details for this API process.</p>
    <section>
      <h2>Build</h2>
      <div class="card"><ul class="rows">
        ${row('Service', data.service)}
        ${row('Version', data.version)}
        ${row('Commit', data.commit)}
        ${row('Environment', data.environment)}
        ${row('Node', data.node)}
      </ul></div>
    </section>
    <section>
      <h2>Mongo</h2>
      <div class="card"><ul class="rows">
        <li><span>Connected</span>${pill(data.mongo.isConnected ? 'up' : 'down')}</li>
        ${row('State', state)}
        ${row('Connect attempts', String(data.mongo.connectAttempts))}
        ${row('Last connected', data.mongo.lastConnectedAt ? formatWhen(data.mongo.lastConnectedAt) : 'not yet')}
        ${row('Last error', data.mongo.lastError ?? 'none')}
        ${row('Pool', `${data.mongo.pool.minPoolSize}–${data.mongo.pool.maxPoolSize}`)}
      </ul></div>
    </section>
    ${metaLine(meta)}
  </main>`;
  return pageDocument('Version · Learnova', main);
}
