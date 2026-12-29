import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export type Profile = { display_name: string | null; avatar_url: string | null; bio: string | null };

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
