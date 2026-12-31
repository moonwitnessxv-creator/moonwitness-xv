import type { FastifyRequest } from "fastify";

// Only trust direct connections to this machine's own browser-facing port.
export function localSetup(req: FastifyRequest) {
  const { remoteAddress, localPort } = req.raw.socket;
  if (
    process.env.XV_LOCAL_ONBOARDING !== "1" ||
    !localPort ||
    !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(remoteAddress ?? "")
  )
    return false;
  if (
    Object.keys(req.headers).some(
      (h) =>
        h === "forwarded" || h.startsWith("x-forwarded-") || h === "x-real-ip",
    )
  )
    return false;
  const host = req.headers.host;
  if (
    !host ||
    !["127.0.0.1", "localhost", "[::1]"].some(
      (name) => host === name + ":" + localPort,
    )
  )
    return false;
  if (
    req.headers["sec-fetch-site"] &&
    req.headers["sec-fetch-site"] !== "same-origin"
  )
    return false;
  return (
    req.method === "GET" || req.headers.origin === req.protocol + "://" + host
  );
}
