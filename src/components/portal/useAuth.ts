import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export type Profile = { display_name: string | null; avatar_url: string | null; bio: string | null };

export const OAUTH_ERROR_KEY = "hadaratAuthError";

/**
 * If the user returned from an OAuth provider with an error (cancelled
 * Google sign-in, provider misconfiguration, …), remember it so the auth
 * dialog can explain instead of failing silently. Only the error params are
 * cleaned from the URL; everything else (e.g. the PKCE `code`) is left for
 * supabase-js to consume.
 */
export function captureOAuthReturnError(): void {
  try {
    const params = new URLSearchParams(window.location.search);
    const rawHash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : window.location.hash;
    const hashParams = new URLSearchParams(rawHash);
    const error = params.get("error") || hashParams.get("error");
    const description = params.get("error_description") || hashParams.get("error_description");
    if (!error && !description) return;
    localStorage.setItem(OAUTH_ERROR_KEY, JSON.stringify({ error: error ?? "", description: description ?? "", at: Date.now() }));
    params.delete("error");
    params.delete("error_description");
    hashParams.delete("error");
    hashParams.delete("error_description");
    const search = params.toString();
    const hash = hashParams.toString();
    window.history.replaceState(null, "", window.location.pathname + (search ? `?${search}` : "") + (hash ? `#${hash}` : ""));
  } catch {
    /* storage or history unavailable: nothing to capture */
  }
}

export function displayNameOf(user: User | null, profile: Profile | null) {
  if (!user) return "";
  const m = user.user_metadata as Record<string, string | undefined>;
  return profile?.display_name || m["display_name"] || m["full_name"] || m["name"] || user.email?.split("@")[0] || "مستكشف";
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    captureOAuthReturnError();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      setReady(true);
      // Password-recovery links can land on the site root when their origin
      // is not allowlisted in Supabase; send the user to the reset page either way.
      if (event === "PASSWORD_RECOVERY" && window.location.pathname !== "/reset-password") {
        window.location.assign("/reset-password");
      }
    });
    void supabase.auth.getSession().then(({ data: d }) => {
      setUser(d.session?.user ?? null);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    let alive = true;
    void supabase
      .from("profiles")
      .select("display_name, avatar_url, bio")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (alive) setProfile(data ?? null);
      });
    return () => {
      alive = false;
    };
  }, [user]);

  return { user, profile, setProfile, ready, name: displayNameOf(user, profile) };
}
