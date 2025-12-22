import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const required = [
  'JWT_SECRET',
  'DATABASE_URL'
];

for (const key of required) {
  if (!process.env[key]) {
    // Allow missing in dev but warn
    if (process.env.NODE_ENV !== 'production') continue;
    throw new Error(`Missing required env var: ${key}`);
  }
}

