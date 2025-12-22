// AI Configuration and Quota Management

export const aiConfig = {
  // Rate limiting
  API_RATE_LIMIT_MS: parseInt(process.env.AI_RATE_LIMIT_MS) || 1000, // 1 second between calls
  QUOTA_RETRY_DELAY_MS: parseInt(process.env.AI_QUOTA_RETRY_DELAY_MS) || 60000, // 1 minute
  
  // Model settings
  DEFAULT_MODEL: process.env.OPENAI_MODEL || 'gpt-3.5-turbo',
  MAX_TOKENS: parseInt(process.env.OPENAI_MAX_TOKENS) || 500,
  TEMPERATURE: parseFloat(process.env.OPENAI_TEMPERATURE) || 0.1,
  
  // Feature flags
  ENABLE_AI_EXTRACTION: process.env.ENABLE_AI_EXTRACTION !== 'false',
  ENABLE_AI_SUMMARIZATION: process.env.ENABLE_AI_SUMMARIZATION !== 'false',
  
  // Fallback settings
  USE_ENHANCED_FALLBACK: process.env.USE_ENHANCED_FALLBACK !== 'false',
  
  // Quota management
  DAILY_REQUEST_LIMIT: parseInt(process.env.DAILY_AI_REQUEST_LIMIT) || 1000,
  HOURLY_REQUEST_LIMIT: parseInt(process.env.HOURLY_AI_REQUEST_LIMIT) || 100,
  
  // Error handling
  MAX_RETRY_ATTEMPTS: parseInt(process.env.AI_MAX_RETRY_ATTEMPTS) || 3,
  BACKOFF_MULTIPLIER: parseFloat(process.env.AI_BACKOFF_MULTIPLIER) || 2,
};

// Usage tracking
export class QuotaTracker {
  constructor() {
    this.dailyUsage = 0;
    this.hourlyUsage = 0;
    this.lastResetTime = Date.now();
    this.lastHourResetTime = Date.now();
  }
  
  reset() {
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    const oneHour = 60 * 60 * 1000;
    
    // Reset daily counter
    if (now - this.lastResetTime > oneDay) {
      this.dailyUsage = 0;
      this.lastResetTime = now;
    }
    
    // Reset hourly counter
    if (now - this.lastHourResetTime > oneHour) {
      this.hourlyUsage = 0;
      this.lastHourResetTime = now;
    }
  }
  
  canMakeRequest() {
    this.reset();
    return this.dailyUsage < aiConfig.DAILY_REQUEST_LIMIT && 
           this.hourlyUsage < aiConfig.HOURLY_REQUEST_LIMIT;
  }
  
  recordRequest() {
    this.reset();
    this.dailyUsage++;
    this.hourlyUsage++;
  }
  
  getRemainingQuota() {
    this.reset();
    return {
      daily: aiConfig.DAILY_REQUEST_LIMIT - this.dailyUsage,
      hourly: aiConfig.HOURLY_REQUEST_LIMIT - this.hourlyUsage
    };
  }
}

// Global quota tracker instance
export const quotaTracker = new QuotaTracker();