import './setup/env.js';
import { createServer } from './setup/app.js';
import { logger } from './setup/logger.js';

const port = process.env.PORT || 4003;

const app = await createServer();

app.listen(port, () => {
  logger.info({ port }, 'Server listening');
});

