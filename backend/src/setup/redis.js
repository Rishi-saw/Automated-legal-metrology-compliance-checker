import Redis from 'ioredis';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
export const redis = new Redis(redisUrl, { lazyConnect: true });

export async function ensureRedis() {
  if (redis.status === 'end' || redis.status === 'wait') {
    await redis.connect();
  }
  return redis;
}

