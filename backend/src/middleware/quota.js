// In-memory quota tracking for development (fallback when Redis is not available)
const memoryQuotas = new Map();

const TIER_LIMITS = {
  FREE: { perMinute: 30, perDay: 200 },
  PRO: { perMinute: 120, perDay: 5000 },
  ENTERPRISE: { perMinute: 600, perDay: 50000 }
};

// Helper function to get/set memory quotas
function getMemoryQuota(key) {
  const quota = memoryQuotas.get(key);
  if (!quota || quota.expiry < Date.now()) {
    return 0;
  }
  return quota.count;
}

function setMemoryQuota(key, count, ttlSeconds) {
  memoryQuotas.set(key, {
    count,
    expiry: Date.now() + (ttlSeconds * 1000)
  });
}

export function quotaGuard(namespace) {
  return async (req, res, next) => {
    try {
      const userId = req.user?.id;
      const tier = req.user?.subscriptionTier || 'FREE';
      if (!userId) return res.status(401).json({ error: 'Unauthorized' });
      const limits = TIER_LIMITS[tier] || TIER_LIMITS.FREE;

      // Try Redis first, fallback to memory
      try {
        const { ensureRedis } = await import('../setup/redis.js');
        const redis = await ensureRedis();
        
        const minuteKey = `quota:${namespace}:m:${userId}:${new Date().toISOString().slice(0,16)}`;
        const dayKey = `quota:${namespace}:d:${userId}:${new Date().toISOString().slice(0,10)}`;

        const [[m], [d]] = await Promise.all([
          redis.multi().incr(minuteKey).expire(minuteKey, 60).exec(),
          redis.multi().incr(dayKey).expire(dayKey, 86400).exec()
        ]);

        const mCount = Array.isArray(m) ? m[1] : m;
        const dCount = Array.isArray(d) ? d[1] : d;

        if (mCount > limits.perMinute) return res.status(429).json({ error: 'Rate limit exceeded (minute)' });
        if (dCount > limits.perDay) return res.status(429).json({ error: 'Rate limit exceeded (day)' });
        
      } catch (redisError) {
        // Fallback to memory-based quota tracking
        console.warn('Redis not available, using memory-based quotas:', redisError.message);
        
        const now = new Date();
        const minuteKey = `quota:${namespace}:m:${userId}:${now.toISOString().slice(0,16)}`;
        const dayKey = `quota:${namespace}:d:${userId}:${now.toISOString().slice(0,10)}`;
        
        const mCount = getMemoryQuota(minuteKey) + 1;
        const dCount = getMemoryQuota(dayKey) + 1;
        
        setMemoryQuota(minuteKey, mCount, 60);
        setMemoryQuota(dayKey, dCount, 86400);
        
        if (mCount > limits.perMinute) return res.status(429).json({ error: 'Rate limit exceeded (minute)' });
        if (dCount > limits.perDay) return res.status(429).json({ error: 'Rate limit exceeded (day)' });
      }
      
      next();
    } catch (e) { 
      console.error('Quota guard error:', e.message);
      // In case of any error, allow the request to proceed in development
      if (process.env.NODE_ENV === 'development') {
        next();
      } else {
        next(e);
      }
    }
  };
}

