import { handleApiRequest } from './apiRouter.ts';
import { CloudflareKVStorageAdapter, type KVNamespaceLike } from './storage.ts';

export interface CloudflareEnv {
  LOYALTY_KV?: KVNamespaceLike;
  ASSETS?: {
    fetch(request: Request): Promise<Response>;
  };
}

/**
 * Ready-to-deploy Cloudflare Worker entry point for loyalty.merqato.digital.
 * Serves /api/* via Cloudflare KV and falls back to static Vite build assets.
 */
export default {
  async fetch(request: Request, env: CloudflareEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      if (!env.LOYALTY_KV) {
        return new Response(
          JSON.stringify({
            error: 'LOYALTY_KV binding is not configured in wrangler.toml.',
          }),
          {
            status: 503,
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
          }
        );
      }
      const storage = new CloudflareKVStorageAdapter(env.LOYALTY_KV);
      return handleApiRequest(request, storage);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Static assets binding (ASSETS) not configured.', { status: 404 });
  },
};
