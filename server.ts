import { createAppServer } from './server/app.ts';

const PORT = 3000;
const HOST = '0.0.0.0';

async function bootstrap() {
  const { server } = await createAppServer({ enableVite: true });
  server.listen(PORT, HOST, () => {
    console.log(
      `CRT Trading Intelligence server listening on http://${HOST}:${PORT} (SIGNAL_ONLY=true)`
    );
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start CRT Trading Intelligence server:', err);
  process.exit(1);
});
