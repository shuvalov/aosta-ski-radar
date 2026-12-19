import { onRequestGet as handleForecast } from '../functions/api/forecast';
import { onRequestGet as handleStatus } from '../functions/api/status';

interface Env {
  ASSETS: Fetcher;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/api/forecast') {
      return handleForecast({
        request,
        env,
        waitUntil: ctx.waitUntil.bind(ctx),
        passThroughOnException: ctx.passThroughOnException.bind(ctx),
        params: {},
        data: {},
        functionPath: '/api/forecast',
        next: () => env.ASSETS.fetch(request),
      } as unknown as Parameters<typeof handleForecast>[0]);
    }

    if (request.method === 'GET' && url.pathname === '/api/status') {
      return handleStatus({
        request,
        env,
        waitUntil: ctx.waitUntil.bind(ctx),
        passThroughOnException: ctx.passThroughOnException.bind(ctx),
        params: {},
        data: {},
        functionPath: '/api/status',
        next: () => env.ASSETS.fetch(request),
      } as unknown as Parameters<typeof handleStatus>[0]);
    }

    return env.ASSETS.fetch(request);
  },
};
