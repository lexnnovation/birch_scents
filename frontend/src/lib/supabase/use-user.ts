"use client";

import { useEffect, useState } from "react";
import { createClient } from "./client";

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
}

interface UseUserState {
  user: SessionUser | null;
  /** True until the first auth check resolves. */
  loading: boolean;
}

function toSessionUser(
  id: string | undefined,
  email: string | undefined,
  meta: Record<string, unknown> | undefined,
): SessionUser | null {
  if (!id || !email) return null;
  const name =
    (meta?.name as string | undefined) ?? (meta?.full_name as string | undefined) ?? null;
  return { id, email, name };
}

/**
 * The real Supabase session (CLAUDE.md §6), replacing the Phase 5 mock auth
 * store. Uses `getClaims()` on load: it refreshes an expired session, then
 * verifies the token locally against Supabase's cached public key instead of
 * calling Supabase Auth on every page load (that counted toward egress). Then
 * it stays in sync via `onAuthStateChange` for sign-in/sign-out/token-refresh
 * events. Laravel still fully verifies the token on every API call.
 */
export function useUser(): UseUserState {
  const [state, setState] = useState<UseUserState>({ user: null, loading: true });

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    supabase.auth.getClaims().then(({ data }) => {
      const claims = data?.claims;
      if (active)
        setState({
          user: toSessionUser(
            claims?.sub,
            claims?.email as string | undefined,
            claims?.user_metadata as Record<string, unknown> | undefined,
          ),
          loading: false,
        });
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (active)
        setState({
          user: toSessionUser(user?.id, user?.email, user?.user_metadata),
          loading: false,
        });
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return state;
}
