import Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().port().default(3000),
  DATABASE_URL: Joi.string().required(),
  REDIS_URL: Joi.string().default('redis://localhost:6379'),

  // Auth & Security – nếu NODE_ENV=production thì bắt buộc cấu hình, còn dev/test/CI có default
  JWT_SECRET: Joi.string()
    .min(16)
    .default('novatech-lms-super-secret-jwt-key-2026-dev-32chars'),
  JWT_EXPIRES_IN: Joi.string().default('24h'),
  BCRYPT_ROUNDS: Joi.number().integer().min(4).max(15).default(10),

  // API & CORS
  CORS_ORIGINS: Joi.string().default(
    'http://localhost:3000,http://localhost:3001,http://localhost:3002,http://127.0.0.1:3000,http://127.0.0.1:3001',
  ),
  RESPONSE_ENVELOPE: Joi.boolean().default(false),

  // HRM & Onboarding
  HRM_API_KEY: Joi.string()
    .min(16)
    .default('novatech-hrm-secret-api-key-2026'),
  HRM_INTEGRATION_ENABLED: Joi.boolean().default(true),
  ONBOARDING_PATH_CODE: Joi.string().default('path-fresher-java'),
  ONBOARDING_DEADLINE_DAYS: Joi.number().integer().min(1).default(30),

  // Business Rules (BR-01, BR-02, LP)
  PATH_REQUIRED_UNITS: Joi.number().integer().min(1).default(4),
  STRICT_LESSON_ORDER: Joi.boolean().default(false),
  QUIZ_PASS_MIN: Joi.number().min(70).max(100).default(70),
  COMPETENCY_PROFICIENT_MIN: Joi.number().min(0).max(100).default(70),
  COMPETENCY_ADVANCED_MIN: Joi.number().min(0).max(100).default(90),

  // File Upload & Notifications
  UPLOAD_DIR: Joi.string().default('./uploads'),
  MAX_UPLOAD_MB: Joi.number().integer().min(1).default(20),
  REMINDER_CRON: Joi.string().default('0 8 * * *'),
  TZ: Joi.string().default('Asia/Ho_Chi_Minh'),
  SEED_DEMO_PASSWORD: Joi.string().default('Password123!'),

  // AI Tutor (RAG – Google Gemini & pgvector)
  GEMINI_API_KEY: Joi.string().allow('').optional().default(''),
  GEMINI_CHAT_MODEL: Joi.string().default('gemini-2.5-flash'),
  GEMINI_EMBEDDING_MODEL: Joi.string().default('gemini-embedding-001'),
  RAG_TOP_K: Joi.number().integer().min(1).max(15).default(5),
  RAG_MIN_SIMILARITY: Joi.number().min(0).max(1).default(0.45),
  AI_RATE_LIMIT_PER_MINUTE: Joi.number().integer().min(1).default(15),
});

