/**
 * Caller authorization for edge functions (Deno side of `request-policy.ts`).
 *
 * authorizeRequest() accepts:
 * - internal calls: Authorization bearer equal to the service-role key (other functions,
 *   scheduled jobs), when `allowInternal` is true;
 * - signed-in users verified with Auth.getUser(), optionally limited to `roles`
 *   (checked against user_roles and the active organization membership).
 * Anything else gets 401 (no or invalid credentials) or 403 (role not allowed).
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { classifyCaller, roleAllowed } from "./request-policy.ts";

export interface AuthorizedCaller {
  internal: boolean;
  userId: string | null;
  email: string | null;
  roles: string[];
  organizationId: string | null;
}

export type AuthorizationResult =
  | { ok: true; caller: AuthorizedCaller }
  | { ok: false; response: Response };

export interface AuthorizeOptions {
  /** Accept calls made with the service-role key. Default false. */
  allowInternal?: boolean;
  /** Roles a signed-in user needs (any of). Omit to accept any signed-in user. */
  roles?: readonly string[];
  /** Headers merged into the 401/403 responses (CORS). */
  headers?: Record<string, string>;
}

function deny(status: 401 | 403, error: string, headers: Record<string, string> = {}): AuthorizationResult {
  return {
    ok: false,
    response: new Response(JSON.stringify({ error }), {
      status,
      headers: { ...headers, "Content-Type": "application/json" },
    }),
  };
}

export async function authorizeRequest(req: Request, opts: AuthorizeOptions = {}): Promise<AuthorizationResult> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const cls = classifyCaller(req.headers.get("Authorization"), serviceKey);

  if (cls.kind === "internal") {
    if (!opts.allowInternal) return deny(403, "Not allowed for this caller", opts.headers);
    return { ok: true, caller: { internal: true, userId: null, email: null, roles: [], organizationId: null } };
  }
  if (cls.kind === "anonymous") return deny(401, "Authentication required", opts.headers);

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: userData, error } = await admin.auth.getUser(cls.token);
  const user = userData?.user;
  if (error || !user) return deny(401, "Invalid authentication token", opts.headers);

  const roles: string[] = [];
  let organizationId: string | null = null;

  const { data: roleRow } = await admin.from("user_roles").select("role").eq("user_id", user.id).limit(1).maybeSingle();
  if (roleRow?.role) roles.push(String(roleRow.role));

  const { data: member } = await admin
    .from("organization_users")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();
  if (member) {
    organizationId = (member.organization_id as string | null) ?? null;
    if (member.role) roles.push(String(member.role));
  }

  if (opts.roles && !roles.some((r) => roleAllowed(r, opts.roles!))) {
    return deny(403, "Insufficient permissions", opts.headers);
  }

  return {
    ok: true,
    caller: { internal: false, userId: user.id, email: user.email ?? null, roles, organizationId },
  };
}
