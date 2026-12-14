import { renderHandshakeSwaggerHtml } from '../../../lib/openapi';

export const dynamic = 'force-dynamic';

export function GET() {
  return new Response(renderHandshakeSwaggerHtml(), {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store'
    }
  });
}
