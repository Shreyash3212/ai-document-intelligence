export type HeaderRule = {
  source: string;
  headers: { key: string; value: string }[];
};

/**
 * Content Security Policy without nonces. Nonces need every page to render
 * dynamically and do not work with Partial Prerendering, which this app uses.
 * The cost: scripts may be inline ('unsafe-inline'). Everything else is locked down.
 */
export function buildContentSecurityPolicy(isDevelopment: boolean): string {
  return [
    "default-src 'self'",
    // React uses eval for debugging in development only.
    `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    // Hot reload uses WebSockets in development only.
    isDevelopment ? "connect-src 'self' ws: wss:" : "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function securityHeaderRules(isDevelopment: boolean): HeaderRule[] {
  const everywhere = [
    {
      key: "Content-Security-Policy",
      value: buildContentSecurityPolicy(isDevelopment),
    },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  ];

  // HSTS is ignored over plain HTTP, and only makes sense in production.
  if (!isDevelopment) {
    everywhere.push({
      key: "Strict-Transport-Security",
      value: "max-age=31536000; includeSubDomains",
    });
  }

  return [
    { source: "/(.*)", headers: everywhere },
    // Health data, auth responses and downloads must never be cached.
    {
      source: "/api/:path*",
      headers: [{ key: "Cache-Control", value: "no-store" }],
    },
  ];
}