export function afterSignIn(next: string | null, role: "owner" | "client") {
  if (next && /^\/app(?:\/[a-z-]+)?$/.test(next)) return next;
  if (role === "owner" && next && /^\/owner(?:\/[a-z-]+)?$/.test(next)) return next;
  return role === "owner" ? "/owner" : "/app";
}
