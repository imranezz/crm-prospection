import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * En local, `npm run dev` exécute les fonctions de /api (comme Vercel en production)
 * avec les variables de .env.local — dont ANTHROPIC_API_KEY, qui reste côté serveur.
 */
function apiLocale(): Plugin {
  return {
    name: 'api-locale',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv('development', process.cwd(), '')
      for (const k of ['ANTHROPIC_API_KEY', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY']) {
        if (env[k] && !process.env[k]) process.env[k] = env[k]
      }
      server.middlewares.use(async (req, res, next) => {
        const nom = req.url?.match(/^\/api\/([a-z-]+)(?:[?#]|$)/)?.[1]
        if (!nom) return next()
        try {
          const mod = (await server.ssrLoadModule(`/api/${nom}.ts`)) as {
            default: { fetch: (r: Request) => Promise<Response> }
          }
          const morceaux: Buffer[] = []
          for await (const m of req) morceaux.push(m as Buffer)
          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
          // Comme Vercel : l'IP vient du serveur, jamais d'un en-tête fourni par le client.
          headers.delete('x-forwarded-for')
          headers.set('x-real-ip', req.socket.remoteAddress ?? '127.0.0.1')
          const sansCorps = req.method === 'GET' || req.method === 'HEAD'
          const reponse = await mod.default.fetch(
            new Request(`http://${req.headers.host}${req.url}`, {
              method: req.method,
              headers,
              body: sansCorps ? undefined : Buffer.concat(morceaux),
            }),
          )
          res.statusCode = reponse.status
          reponse.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(Buffer.from(await reponse.arrayBuffer()))
        } catch (e) {
          server.ssrFixStacktrace(e as Error)
          next(e)
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), apiLocale()],
  // supabase-js (client + realtime) pèse ~150 Ko gzip : acceptable pour une app interne.
  build: { chunkSizeWarningLimit: 700 },
})
