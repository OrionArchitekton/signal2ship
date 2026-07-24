const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

export function assertLocalSameOrigin(request: Request) {
  const requestUrl = new URL(request.url);
  if (!LOCAL_HOSTS.has(requestUrl.hostname)) {
    throw new Error("Live provider actions are restricted to the local demo host");
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    throw new Error("Cross-origin provider action rejected");
  }
  const originUrl = new URL(origin);
  if (
    !LOCAL_HOSTS.has(originUrl.hostname) ||
    originUrl.port !== requestUrl.port
  ) {
    throw new Error("Cross-origin provider action rejected");
  }
}
