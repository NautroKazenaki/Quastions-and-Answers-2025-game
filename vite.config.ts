import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFile } from 'node:fs/promises'
import path from 'path'

/** На своём компьютере выполняет те же функции из папки api, что и Vercel. */
function localApi(): Plugin {
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use('/local-blob', async (req, res, next) => {
        const root = path.resolve('.local-blob')
        const file = path.join(root, decodeURIComponent((req.url ?? '').split('?')[0]))
        if (!file.startsWith(root + path.sep)) return next()
        try {
          res.end(await readFile(file))
        } catch {
          next()
        }
      })
      server.middlewares.use('/api', async (req, res) => {
        const name = /^\/(\w+)/.exec(req.url ?? '')?.[1]
        try {
          const module = await server.ssrLoadModule(`/api/${name}.ts`)
          const chunks: Buffer[] = []
          for await (const chunk of req) chunks.push(chunk as Buffer)
          const response: Response = await module[req.method ?? 'GET'](
            new Request(`http://localhost/api${req.url}`, {
              method: req.method,
              headers: req.headers as Record<string, string>,
              body: chunks.length > 0 ? Buffer.concat(chunks) : undefined,
            }),
          )
          res.statusCode = response.status
          response.headers.forEach((value, key) => res.setHeader(key, value))
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (error) {
          console.error(error)
          res.statusCode = 500
          res.end()
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localApi()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
