import express from 'express';
import { createApp } from './backend/app.js';

// Vercel detects Express from a direct import in this root entrypoint.
// Keep the API, security middleware, and Neon access in backend/app.js.
const app = express();
app.use(createApp());

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT || 3000);
  // Express 5 passes listen errors (e.g. EADDRINUSE) to this callback.
  app.listen(port, '0.0.0.0', (error) => {
    if (error) {
      console.error(error.code === 'EADDRINUSE'
        ? `Cổng ${port} đang được sử dụng bởi ứng dụng khác. Hãy đặt PORT=<cổng khác> trong .env.local.`
        : error);
      process.exit(1);
    }
    console.log(`Cổng nội trú KTX Khu A đang chạy tại http://localhost:${port}`);
  });
}

export default app;
