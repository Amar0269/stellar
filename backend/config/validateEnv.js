/**
 * Startup environment validation.
 * Require this module AFTER dotenv.config() but BEFORE anything else.
 * If any required variable is missing the process exits immediately
 * with a clear error message — no silent failures in production.
 */

const REQUIRED_ENV_VARS = [
  'MONGO_URI',
  'COMPLAINT_MONGO_URI',
  'MONGO_IOT_URI',
  'JWT_SECRET',
  'ADMIN_EMAIL',
  'ADMIN_PASSWORD',
  'CORS_ORIGINS',
];

const missing = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);

if (missing.length > 0) {
  console.error('\n❌  Missing required environment variables:\n');
  missing.forEach((key) => console.error(`   • ${key}`));
  console.error('\n   Set them in your .env file or hosting dashboard.\n');
  process.exit(1);
}

module.exports = {}; // nothing to export — validation is a side-effect
