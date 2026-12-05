declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    OPENAI_API_KEY?: string;
    OPENAI_MODEL?: string;
    RESEND_API_KEY?: string;
    MAIL_FROM?: string;
    OMNIA_PRIVATE_BOOTSTRAP?: string;
    OMNIA_PRIVATE_REFRESH?: string;
  }
}
