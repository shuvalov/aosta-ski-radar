import { RESORTS } from '../../src/data/resorts';
import type { ResortId, ResortLiveStatus, StatusApiResponse } from '../../src/types/ski';

const SKILIFE_URL = 'https://www.skilife.ski/en/valle-daosta-slope-lift/';
const STATUS_TTL_SECONDS = 1200; // 20 minutes
const FETCH_TIMEOUT_MS = 4000;

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#8211;|&ndash;/gi, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseRatio(text: string): { open: number; total: number } | null {
  const match = text.match(/(\d+)\s*\/\s*(\d+)/);
  if (!match) return null;
  return {
    open: Number.parseInt(match[1], 10),
    total: Number.parseInt(match[2], 10),
  };
}

interface ParsedStationRow {
  station: string;
  liftsOpen: number;
  liftsTotal: number;
  slopesOpen: number;
  slopesTotal: number;
  lastUpdate: string | null;
}

/**
 * Lightweight regex table parser for skilife.ski/en/valle-daosta-slope-lift/
 * Expected columns: Station | Lift open | Slope open | Skirama view | Last update
 */
function parseSkilifeTable(html: string): ParsedStationRow[] {
  const rows: ParsedStationRow[] = [];
  const trRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  const tdRegex = /<td\b[^>]*>([\s\S]*?)<\/td>/gi;

  let trMatch: RegExpExecArray | null;
  while ((trMatch = trRegex.exec(html)) !== null) {
    const trContent = trMatch[1];
    const cells: string[] = [];
    let tdMatch: RegExpExecArray | null;
    tdRegex.lastIndex = 0;
    while ((tdMatch = tdRegex.exec(trContent)) !== null) {
      cells.push(stripTags(tdMatch[1]));
    }

    if (cells.length < 3) continue;
    const lifts = parseRatio(cells[1]);
    const slopes = parseRatio(cells[2]);
    if (!lifts || !slopes) continue;

    const station = cells[0];
    const lastUpdateCell = cells.length >= 5 ? cells[4] : cells[cells.length - 1];
    const lastUpdateMatch = lastUpdateCell?.match(/\d{2}-\d{2}-\d{4}\s+\d{2}:\d{2}/);

    rows.push({
      station,
      liftsOpen: lifts.open,
      liftsTotal: lifts.total,
      slopesOpen: slopes.open,
      slopesTotal: slopes.total,
      lastUpdate: lastUpdateMatch ? lastUpdateMatch[0] : null,
    });
  }

  return rows;
}

function mapStationsToResorts(rows: ParsedStationRow[]): Partial<Record<ResortId, ResortLiveStatus>> {
  const mapped: Partial<Record<ResortId, ResortLiveStatus>> = {};

  for (const resort of RESORTS) {
    const targetNames = resort.skilifeStationNames.map(normalizeName);
    const matchedRows = rows.filter((row) => {
      const norm = normalizeName(row.station);
      return targetNames.some((t) => norm === t || norm.includes(t) || t.includes(norm));
    });

    if (matchedRows.length === 0) continue;

    let liftsOpen = 0;
    let liftsTotal = 0;
    let slopesOpen = 0;
    let slopesTotal = 0;
    let lastUpdate: string | null = null;

    for (const r of matchedRows) {
      liftsOpen += r.liftsOpen;
      liftsTotal += r.liftsTotal;
      slopesOpen += r.slopesOpen;
      slopesTotal += r.slopesTotal;
      if (r.lastUpdate && (!lastUpdate || r.lastUpdate > lastUpdate)) {
        lastUpdate = r.lastUpdate;
      }
    }

    mapped[resort.id] = {
      liftsOpen,
      liftsTotal,
      slopesOpen,
      slopesTotal,
      lastUpdate,
    };
  }

  return mapped;
}

export const onRequestGet: PagesFunction = async (context) => {
  const url = new URL(context.request.url);
  const bypassCache = url.searchParams.get('refresh') === '1';

  const cache = caches.default;
  const cacheKey = new Request(`${url.origin}/api/status`, { method: 'GET' });

  if (!bypassCache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      const body = await cached.text();
      return new Response(body, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': `public, max-age=${STATUS_TTL_SECONDS}`,
          'X-Cache': 'HIT',
        },
      });
    }
  }

  const fetchedAt = new Date().toISOString();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const upstream = await fetch(SKILIFE_URL, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'AostaSkiRadar/1.0 (+https://skilife.ski)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    clearTimeout(timer);

    if (!upstream.ok) {
      const fallback: StatusApiResponse = { status: 'unavailable', fetchedAt, resorts: {} };
      return new Response(JSON.stringify(fallback), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=120',
        },
      });
    }

    const html = await upstream.text();
    const rows = parseSkilifeTable(html);
    const resorts = mapStationsToResorts(rows);
    const count = Object.keys(resorts).length;

    const expectedSkilifeCount = RESORTS.filter((r) => r.skilifeStationNames.length > 0).length;

    const payload: StatusApiResponse = {
      status: count === 0 ? 'unavailable' : count < expectedSkilifeCount ? 'partial' : 'ok',
      fetchedAt,
      resorts,
    };

    const ttl = count > 0 ? STATUS_TTL_SECONDS : 120;
    const response = new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=${ttl}, s-maxage=${ttl}`,
        'X-Cache': 'MISS',
      },
    });

    if (count > 0) {
      context.waitUntil(cache.put(cacheKey, response.clone()));
    }

    return response;
  } catch {
    clearTimeout(timer);
    const fallback: StatusApiResponse = { status: 'unavailable', fetchedAt, resorts: {} };
    return new Response(JSON.stringify(fallback), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=120',
      },
    });
  }
};
