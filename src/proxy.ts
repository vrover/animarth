import {NextResponse} from 'next/server';

// Remotion's local sample uses public/generated. Never serve those private
// prototype assets through the application; Remotion has its own asset server.
export function proxy() {
  return new NextResponse(null, {status: 404});
}

export const config = {matcher: '/generated/:path*'};
