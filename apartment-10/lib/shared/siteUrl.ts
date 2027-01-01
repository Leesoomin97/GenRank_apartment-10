export function getConfiguredSiteUrl() {
  const value = process.env.APARTMENT_SITE_URL?.trim();
  if (!value) return undefined;

  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    url.hash = "";
    url.search = "";
    url.pathname = url.pathname.replace(/\/$/, "");
    return url;
  } catch {
    return undefined;
  }
}

export function siteUrl(pathname: string) {
  const origin = getConfiguredSiteUrl();
  return origin ? new URL(pathname, `${origin.toString().replace(/\/$/, "")}/`).toString() : pathname;
}
