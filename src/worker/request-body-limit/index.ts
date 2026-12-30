import { HTTPException } from "hono/http-exception";
import { factory } from "~/worker/factory";

/**
 * JSON bodies on these routes are tiny (the largest is a batch of ten web
 * vitals), so 64 KiB leaves plenty of headroom while keeping memory bounded.
 */
export const MAX_JSON_BODY_BYTES = 64 * 1024;

const CONTENT_LENGTH = /^\d+$/;

const payloadTooLarge = () =>
  new HTTPException(413, {
    message: `Request body must not exceed ${MAX_JSON_BODY_BYTES} bytes`,
  });

const invalidContentLength = () =>
  new HTTPException(400, { message: "Invalid Content-Length header" });

/**
 * Rejects oversized request bodies before a route or its validator reads them.
 *
 * Mounted on `/api/*`, where every endpoint accepts JSON. A declared
 * `Content-Length` over the limit is rejected without touching the stream.
 * Bodies that arrive without a length (chunked or streamed) are buffered up to
 * the limit and rejected as soon as they cross it, so omitting the header
 * cannot bypass the check. Accepted streamed bodies are replayed downstream.
 *
 * Deliberately not `hono/body-limit`: that middleware parses a malformed
 * `Content-Length` as `NaN`, which compares below the limit and lets the
 * request through, and on overflow it returns without cancelling the request
 * stream. Both are covered by tests here.
 */
export const requestBodyLimit = factory.defineMiddleware(async (context, next) => {
  const request = context.req.raw;
  const body = request.body;

  // GET/HEAD and bodyless POSTs have nothing to measure.
  if (!body) {
    return next();
  }

  const contentLength = request.headers.get("content-length");
  const chunked = request.headers.has("transfer-encoding");

  // `Transfer-Encoding` wins over `Content-Length`, matching fetch semantics.
  if (contentLength !== null && !chunked) {
    if (!CONTENT_LENGTH.test(contentLength)) {
      throw invalidContentLength();
    }

    if (Number(contentLength) > MAX_JSON_BODY_BYTES) {
      throw payloadTooLarge();
    }

    return next();
  }

  const chunks: Uint8Array[] = [];
  const reader = body.getReader();
  let size = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      size += value.byteLength;

      if (size > MAX_JSON_BODY_BYTES) {
        await reader.cancel();
        throw payloadTooLarge();
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const buffered = new Uint8Array(size);
  let offset = 0;

  for (const chunk of chunks) {
    buffered.set(chunk, offset);
    offset += chunk.byteLength;
  }

  // The stream has been consumed, so hand the downstream handler a fresh body.
  context.req.raw = new Request(request, { body: buffered, method: request.method });

  return next();
});
