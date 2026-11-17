// Netlify Function serving the whole API at /api/*.
//
// This is a modern (Request/Response) function, not a Lambda-style one: only modern functions
// get the full Netlify Blobs context, including the uncached URL that strongly consistent
// reads need. The Express app speaks Lambda events, so the request is translated here.
import { createHandler } from '../../server/lambda.js';
import { createBlobStorage } from '../../server/storage-blobs.js';

const api = createHandler(createBlobStorage());

export default async (req) => {
  const url = new URL(req.url);
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  const res = await api(
    {
      httpMethod: req.method,
      path: url.pathname,
      rawUrl: req.url,
      headers: Object.fromEntries(req.headers),
      queryStringParameters: Object.fromEntries(url.searchParams),
      body: hasBody ? await req.text() : null,
      isBase64Encoded: false,
    },
    {},
  );

  const headers = new Headers();
  for (const [name, value] of Object.entries(res.headers || {})) headers.set(name, String(value));
  // Several Set-Cookie headers can't share one header value.
  for (const [name, values] of Object.entries(res.multiValueHeaders || {})) {
    headers.delete(name);
    for (const value of values) headers.append(name, String(value));
  }
  const body = res.isBase64Encoded ? Buffer.from(res.body, 'base64') : res.body;
  // The Response constructor rejects a body on these statuses.
  const noBody = [101, 204, 205, 304].includes(res.statusCode);
  return new Response(noBody ? null : body, { status: res.statusCode, headers });
};

export const config = { path: '/api/*' };
