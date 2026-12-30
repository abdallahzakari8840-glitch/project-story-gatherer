// Everything that lives above the portal iframe: the Thoth guide, accounts and the
// group game room. The portal (same origin) talks to it through window.civBridge.
import { lazy, Suspense, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { AccountDialog, AuthDialog } from "./AuthDialog";
import { RoomDialog } from "./RoomDialog";
import type { CivQuestions } from "./room-logic";
import { narrator } from "./speech";
import type { GuideContext } from "./ThothGuide";
import { OAUTH_ERROR_KEY, useAuth } from "./useAuth";

const ThothGuide = lazy(() => import("./ThothGuide"));

type AuthInfo = { name: string; email: string | null } | null;

export type CivBridge = {
  openGuide: (ctx?: GuideContext) => void;
  setContext: (ctx: GuideContext) => void;
  speak: (text: string, owner?: string, voice?: string) => Promise<void>;
  stopSpeaking: () => void;
  speakingOwner: () => string | null;
  onSpeaking: (cb: (speaking: boolean, owner: string | null) => void) => () => void;
  openAuth: (mode?: "signin" | "signup" | "forgot") => void;
  openAccount: () => void;
  getUser: () => AuthInfo;
  onAuth: (cb: (u: AuthInfo) => void) => () => void;
  registerCivs: (civs: CivQuestions[]) => void;
  openRoom: () => void;
  setLanguage: (language: "ar" | "en") => void;
};

declare global {
  interface Window {
    civBridge?: CivBridge;
  }
}

export default function PortalOverlays() {
  const { user, profile, setProfile, name } = useAuth();
  const [guideOpen, setGuideOpen] = useState(false);
  const [ctx, setCtx] = useState<GuideContext>({});
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [accountOpen, setAccountOpen] = useState(false);
  const [roomOpen, setRoomOpen] = useState(false);
  const [roomCode, setRoomCode] = useState<string | undefined>();
  const [civs, setCivs] = useState<CivQuestions[]>([]);
  const [language, setLanguage] = useState<"ar" | "en">("ar");
  const authListeners = useRef(new Set<(u: AuthInfo) => void>());
  const authInfo = useRef<AuthInfo>(null);

  authInfo.current = user ? { name, email: user.email ?? null } : null;
  useEffect(() => {
    authListeners.current.forEach((cb) => cb(authInfo.current));
  }, [user, name]);

  useEffect(() => {
    const stored = localStorage.getItem("hadaratLang");
    if (stored === "en") setLanguage("en");
  }, []);

  // Returning from Google with an error (cancelled sign-in, misconfigured
  // provider, …): open the sign-in dialog so it can explain what happened.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(OAUTH_ERROR_KEY);
      if (!raw) return;
      const { at = 0 } = JSON.parse(raw) as { at?: number };
      if (Date.now() - at < 10 * 60 * 1000) {
        setAuthMode("signin");
        setAuthOpen(true);
      }
    } catch {
      /* ignore malformed storage */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }, [language]);

  useEffect(() => {
    const bridge: CivBridge = {
      openGuide: (c) => {
        if (c) setCtx(c);
        setGuideOpen(true);
      },
      setContext: (c) => setCtx(c),
      speak: (text, owner = "portal", voice) => narrator.speak(text, owner, voice),
      stopSpeaking: () => narrator.stop(),
      speakingOwner: () => (narrator.speaking ? narrator.owner : null),
      onSpeaking: (cb) => narrator.onChange((v) => cb(v, narrator.owner)),
      openAuth: (mode = "signin") => {
        setAuthMode(mode);
        setAuthOpen(true);
      },
      openAccount: () => (authInfo.current ? setAccountOpen(true) : (setAuthMode("signin"), setAuthOpen(true))),
      getUser: () => authInfo.current,
      onAuth: (cb) => {
        authListeners.current.add(cb);
        cb(authInfo.current);
        return () => authListeners.current.delete(cb);
      },
      registerCivs: (list) => setCivs(list),
      openRoom: () => setRoomOpen(true),
      setLanguage,
    };
    window.civBridge = bridge;
    // The iframe may finish its language setup before this lazy overlay mounts.
    const portal = document.querySelector("iframe")?.contentWindow;
    const portalLanguage = (portal as (Window & { HADARAT?: { getLanguage?: () => string } }) | null)?.HADARAT?.getLanguage?.();
    if (portalLanguage === "ar" || portalLanguage === "en") setLanguage(portalLanguage);
    const room = new URLSearchParams(window.location.search).get("room");
    if (room) {
      setRoomCode(room.toUpperCase().slice(0, 5));
      setRoomOpen(true);
    }
    return () => {
      if (window.civBridge === bridge) delete window.civBridge;
    };
  }, []);

  return (
    <>
      {!guideOpen && (
        <Button
          type="button"
          variant="outline"
          onClick={() => setGuideOpen(true)}
          className="thoth-fab fixed bottom-4 start-4 z-40 flex h-auto items-center gap-2 rounded-full border border-border bg-card py-1.5 pe-4 ps-1.5 text-card-foreground shadow-xl transition hover:-translate-y-0.5"
          aria-label={language === "en" ? "Ask Thoth, god of wisdom" : "اسأل تحوت، إله الحكمة"}
        >
          <span className="grid size-10 place-items-center rounded-full bg-secondary">
            <img
              width={256}
              height={256}
              src="/hadarat-mark.webp"
              alt=""
              className="h-7 w-auto"
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset["fallback"]) {
                  img.dataset["fallback"] = "1";
                  img.src = "/apple-touch-icon.png";
                }
              }}
            />
          </span>
          <span className="text-start leading-tight">
            <b className="block font-display text-sm">{language === "en" ? "Ask Thoth" : "اسأل تحوت"}</b>
            <small className="text-xs text-muted-foreground">{language === "en" ? "History • Civilizations" : "تاريخ • حضارات"}</small>
          </span>
        </Button>
      )}
      {guideOpen && (
        <Suspense fallback={null}>
          <ThothGuide context={ctx} language={language} onClose={() => setGuideOpen(false)} />
        </Suspense>
      )}
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} initialMode={authMode} language={language} />
      {user && <AccountDialog open={accountOpen} onOpenChange={setAccountOpen} user={user} profile={profile} onSaved={setProfile} language={language} />}
      <RoomDialog open={roomOpen} onOpenChange={setRoomOpen} civs={civs} defaultName={name} language={language} {...(roomCode ? { initialCode: roomCode } : {})} />
    </>
  );
}
