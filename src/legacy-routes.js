// The approved policy covers only these exact retired paths, plus their slash variants.
export const gonePaths = new Set([
  "/agent-team-roles", "/agent-team-roles/ko", "/agent-team-protocol",
  "/flavored-stack", "/solo-agent-guards", "/ux-writing-ko",
]);

export function legacyResponse(url, method = "GET") {
  const path = url.pathname.replace(/\/$/, "");
  if (gonePaths.has(path)) {
    const korean = path.endsWith("/ko") || path === "/ux-writing-ko";
    const body = korean ? "이 페이지는 삭제했습니다. 대체 페이지는 없습니다.\n" : "This page has been removed. There is no replacement page.\n";
    return new Response(method === "HEAD" ? null : body, {
      status: 410,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Content-Language": korean ? "ko" : "en" },
    });
  }
  if (path === "/intent-interview" || path === "/intent-interview/ko") {
    if (url.pathname.endsWith("/")) return null;
    return new Response(null, { status: 301, headers: { Location: path + "/" + url.search } });
  }
  // Images for restored pages must reach the asset binding. Other historical subpaths
  // retain their old home redirect; do not broaden the restoration policy.
  if (url.pathname.startsWith("/intent-interview/") && !url.pathname.startsWith("/intent-interview/_files/")) {
    return new Response(null, { status: 301, headers: { Location: "/" + url.search } });
  }
  return null;
}
