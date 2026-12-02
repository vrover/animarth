import {getOwnerAccess} from '../../../server/auth/access';

export const runtime = 'nodejs';
export async function GET(request: Request) {
  const access = await getOwnerAccess(request.headers);
  const headers = {'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer'};
  if (access.status !== 'allowed') {
    const status = access.status === 'signed-out' ? 401 : access.status === 'denied' ? 403 : 503;
    return Response.json({error: {code: status === 401 ? 'UNAUTHENTICATED' : status === 403 ? 'ACCESS_DENIED' : 'AUTH_UNAVAILABLE'}}, {status, headers});
  }
  return Response.json({data: {id: access.owner._id, displayName: access.user.name, email: access.user.email, uiLocale: 'en', timeZone: 'Asia/Calcutta', defaultVideoLanguage: 'hi-IN'}}, {headers});
}
