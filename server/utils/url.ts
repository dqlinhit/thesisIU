/**
 * Utility to determine the correct base URL for the application
 * Works across different hosting environments (Replit, local development, etc.)
 */
export function getBaseUrl(): string {
  // 1. Check if BASE_URL is explicitly set
  if (process.env.BASE_URL) {
    return process.env.BASE_URL;
  }

  // 2. For Replit deployments, use REPLIT_URL if available
  if (process.env.REPLIT_URL) {
    return process.env.REPLIT_URL;
  }

  // 3. For Replit development, construct from REPL_SLUG and REPL_OWNER
  if (process.env.REPL_SLUG && process.env.REPL_OWNER) {
    // Use the newer Replit domain format
    return `https://${process.env.REPL_SLUG}--${process.env.REPL_OWNER}.replit.app`;
  }

  // 4. Check for other common hosting environment variables
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  if (process.env.NETLIFY_URL) {
    return process.env.NETLIFY_URL;
  }

  if (process.env.RENDER_EXTERNAL_URL) {
    return process.env.RENDER_EXTERNAL_URL;
  }

  // 5. For Railway deployments
  if (process.env.RAILWAY_STATIC_URL) {
    return process.env.RAILWAY_STATIC_URL;
  }

  // 6. For Heroku deployments
  if (process.env.HEROKU_APP_NAME) {
    return `https://${process.env.HEROKU_APP_NAME}.herokuapp.com`;
  }

  // 7. Fallback to localhost for local development
  return 'http://localhost:5000';
}

/**
 * Creates a full reset password URL with the given token
 */
export function createResetPasswordUrl(token: string): string {
  const baseUrl = getBaseUrl();
  return `${baseUrl}/reset-password?token=${token}`;
}

/**
 * Get base URL from HTTP request headers (most reliable method)
 */
export function getBaseUrlFromRequest(req: any): string {
  if (req && req.headers) {
    const host = req.headers.host;
    // For Replit, always use HTTPS for external URLs
    const protocol = req.headers['x-forwarded-proto'] || 
                    (host && host.includes('.replit.') ? 'https' : 'http');
    
    if (host && !host.includes('localhost')) {
      return `${protocol}://${host}`;
    }
  }
  
  return getBaseUrl();
}

/**
 * Log the detected base URL for debugging
 */
export function logDetectedUrl(): void {
  const baseUrl = getBaseUrl();
  console.log(`Base URL detected: ${baseUrl}`);
  
  if (process.env.NODE_ENV === 'development') {
    console.log('Environment variables checked:');
    console.log(`- BASE_URL: ${process.env.BASE_URL || 'not set'}`);
    console.log(`- REPLIT_URL: ${process.env.REPLIT_URL || 'not set'}`);
    console.log(`- REPL_SLUG: ${process.env.REPL_SLUG || 'not set'}`);
    console.log(`- REPL_OWNER: ${process.env.REPL_OWNER || 'not set'}`);
  }
}