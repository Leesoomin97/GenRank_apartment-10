const GENRANK_HOSTS = new Set(["genrank.com", "www.genrank.com"]);
const NAVER_SEARCH_HOST = "search.naver.com";

export type ExternalUrlKind = "genrank" | "naverSearch" | "external";

function isBlockedHost(hostname: string) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  return host === "localhost" || host.endsWith(".localhost") || host === "127.0.0.1" || host === "0.0.0.0" || host === "::1" || host.startsWith("10.") || host.startsWith("192.168.") || host.startsWith("169.254.") || /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);
}

export function isAllowedExternalUrl(value: unknown, kind: ExternalUrlKind = "external"): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > 4096) return false;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || isBlockedHost(url.hostname)) return false;
    if (url.port && url.port !== "443") return false;
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    if (kind === "genrank") return GENRANK_HOSTS.has(host) && url.pathname.startsWith("/ko-kr/");
    if (kind === "naverSearch") return host === NAVER_SEARCH_HOST && url.pathname === "/search.naver";
    return true;
  } catch {
    return false;
  }
}
