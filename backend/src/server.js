
import './setup/env.js';
import { createServer } from './setup/app.js';
import { logger } from './setup/logger.js';

const app = await createServer();

// Local development only
if (!process.env.VERCEL) {
  const port = process.env.PORT || 4003;

  app.listen(port, () => {
    logger.info({ port }, 'Server listening');
  });
}

export default app;
