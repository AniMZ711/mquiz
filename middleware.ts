/// <reference types="node" />
/**
 * Vercel Routing Middleware: HTTP Basic Auth guard for the whole site.
 * Credentials come from the BASIC_AUTH_USER / BASIC_AUTH_PASSWORD env vars
 * (set them in the Vercel project settings — never with a VITE_ prefix,
 * otherwise they would be bundled into the client).
 */
export const config = {
  matcher: '/:path*',
}

function safeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0)
  }
  return diff === 0
}

function unauthorized(): Response {
  return new Response('Authentication required', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="mquiz", charset="UTF-8"' },
  })
}

export default function middleware(request: Request): Response | undefined {
  const user = process.env.BASIC_AUTH_USER
  const password = process.env.BASIC_AUTH_PASSWORD

  // Fail closed: without configured credentials nobody gets in.
  if (!user || !password) {
    return new Response('Site protection is not configured', { status: 503 })
  }

  const header = request.headers.get('authorization') ?? ''
  const [scheme, encoded] = header.split(' ')
  if (scheme !== 'Basic' || !encoded) return unauthorized()

  let decoded: string
  try {
    decoded = atob(encoded)
  } catch {
    return unauthorized()
  }

  const sep = decoded.indexOf(':')
  if (sep < 0) return unauthorized()

  const okUser = safeEqual(decoded.slice(0, sep), user)
  const okPassword = safeEqual(decoded.slice(sep + 1), password)
  if (!okUser || !okPassword) return unauthorized()

  // Returning nothing lets the request continue to the static site.
  return undefined
}
