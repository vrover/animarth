import {getAuthService} from '../../../../server/auth/service';
import {readAuthConfig} from '../../../../server/auth/config';
import {isAllowedSignInBody} from '../../../../server/auth/policy';

export const runtime = 'nodejs';
const responseHeaders = {'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer'};
const fail = (status: number, code: string) => Response.json({error: {code}}, {status, headers: responseHeaders});
const safeRedirect = (url: string) => new Response(null, {status: 303, headers: {...responseHeaders, Location: url}});

async function handle(request: Request) {
  const path = new URL(request.url).pathname.replace('/api/auth/', '');
  const allowed = request.method === 'GET' ? ['callback/google'] : ['sign-in/social', 'sign-out'];
  if (!allowed.includes(path)) return fail(404, 'NOT_FOUND');
  const config = readAuthConfig();
  if (!config) return fail(503, 'AUTH_UNAVAILABLE');
  if (request.method === 'POST') {
    if (request.headers.get('origin') !== config.baseURL) return fail(403, 'ORIGIN_REJECTED');
    if (!request.headers.get('content-type')?.startsWith('application/json')) return fail(415, 'JSON_REQUIRED');
    if (path === 'sign-in/social') {
      try {if (!isAllowedSignInBody(await request.clone().json())) return fail(400, 'INVALID_SIGN_IN');}
      catch {return fail(400, 'INVALID_SIGN_IN');}
    }
  }
  try {
    const {auth} = await getAuthService();
    const result = await auth.handler(request);
    if (request.method === 'GET') {
      const location = result.headers.get('location');
      if (location) {
        const destination = new URL(location, config.baseURL);
        if (destination.origin === config.baseURL && destination.pathname === '/sign-in') {
          const denied = destination.searchParams.getAll('error').includes('ACCESS_DENIED');
          result.headers.set('location', `${config.baseURL}${denied ? '/access-denied' : '/sign-in?error=sign_in_failed'}`);
        }
      } else if (result.status >= 400) {
        const body = await result.clone().json().catch(() => null);
        return safeRedirect(`${config.baseURL}${body?.code === 'ACCESS_DENIED' ? '/access-denied' : '/sign-in?error=sign_in_failed'}`);
      }
    }
    for (const [key, value] of Object.entries(responseHeaders)) result.headers.set(key, value);
    return result;
  } catch {
    if (request.method === 'GET') return safeRedirect(`${config.baseURL}/sign-in?error=service_unavailable`);
    return fail(503, 'AUTH_UNAVAILABLE');
  }
}
export const GET = handle;
export const POST = handle;
