import { defineConfig, loadEnv } from 'vite';

// Только для разработки: имитирует серверную функцию Vercel /api/chat,
// чтобы чат с ИИ работал при запуске `npm run dev` без Vercel CLI.
function devApi(env) {
  return {
    name: 'dev-api',
    configureServer(server) {
      server.middlewares.use('/api/chat', async (req, res) => {
        for (const key of ['GROQ_API_KEY', 'GROQ_MODEL', 'GEMINI_API_KEY', 'GEMINI_MODEL']) {
          if (env[key] && !process.env[key]) process.env[key] = env[key];
        }
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        try {
          req.body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
        } catch {
          req.body = {};
        }
        res.status = (code) => {
          res.statusCode = code;
          return res;
        };
        res.json = (data) => {
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(data));
          return res;
        };
        const { default: handler } = await server.ssrLoadModule('/api/chat.js');
        await handler(req, res);
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [devApi(loadEnv(mode, process.cwd(), ''))],
}));
