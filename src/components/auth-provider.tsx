"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { getBackendClient } from "@/lib/backend-client";

export type AuthUser = {
  id: string;
  email?: string;
  name?: string;
};

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

type AuthResult = {
  error?: string;
  notice?: string;
};

type AuthContextValue = {
  status: AuthStatus;
  user: AuthUser | null;
  configured: boolean;
  signIn: (input: { email: string; password: string }) => Promise<AuthResult>;
  signUp: (input: {
    name: string;
    email: string;
    password: string;
  }) => Promise<AuthResult>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const BACKEND_CONFIGURED = Boolean(
  process.env.AMPLIFY_BACKEND_URL && process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
);

function formatAuthError(error: {
  code?: string;
  status?: number;
  message?: string;
}): string {
  if (error.status === 0) {
    return "Cannot reach the authentication server. Please try again.";
  }
  switch (error.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "Invalid email or password.";
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
    case "USER_ALREADY_EXISTS":
      return "An account with that email already exists.";
    case "PASSWORD_TOO_SHORT":
      return "Password must be at least 8 characters.";
    case "INVALID_EMAIL":
      return "Please enter a valid email address.";
    case "EMAIL_NOT_VERIFIED":
      return "Please verify your email address before signing in.";
    default:
      return "Authentication failed. Please check your details and try again.";
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);

  const loadSession = useCallback(async () => {
    try {
      const backend = getBackendClient();
      const { data, error } = await backend.auth.getSession();
      if (error || !data.session?.user) {
        setUser(null);
        setStatus("unauthenticated");
        return;
      }
      setUser({
        id: data.session.user.id,
        email: data.session.user.email,
        name: data.session.user.name,
      });
      setStatus("authenticated");
    } catch (error) {
      console.error("Failed to check session", error);
      setUser(null);
      setStatus("unauthenticated");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      if (!BACKEND_CONFIGURED) {
        setUser(null);
        setStatus("unauthenticated");
        return;
      }
      try {
        const backend = getBackendClient();
        const { data, error } = await backend.auth.getSession();
        if (cancelled) return;
        if (error || !data.session?.user) {
          setUser(null);
          setStatus("unauthenticated");
          return;
        }
        setUser({
          id: data.session.user.id,
          email: data.session.user.email,
          name: data.session.user.name,
        });
        setStatus("authenticated");
      } catch (error) {
        if (cancelled) return;
        console.error("Failed to check session", error);
        setUser(null);
        setStatus("unauthenticated");
      }
    }

    void hydrate();

    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(
    async ({
      email,
      password,
    }: {
      email: string;
      password: string;
    }): Promise<AuthResult> => {
      try {
        const backend = getBackendClient();
        const { data, error } = await backend.auth.signIn.email({
          email: email.trim(),
          password,
        });
        if (error) {
          console.error("Sign in failed", error.code, error.message);
          return { error: formatAuthError(error) };
        }
        const signedInUser = data?.user ?? data?.session?.user;
        if (signedInUser) {
          setUser({
            id: signedInUser.id,
            email: signedInUser.email,
            name: signedInUser.name,
          });
          setStatus("authenticated");
          return {};
        }
        await loadSession();
        return {};
      } catch (error) {
        console.error("Sign in error", error);
        return { error: "Cannot reach the authentication server." };
      }
    },
    [loadSession],
  );

  const signUp = useCallback(
    async ({
      name,
      email,
      password,
    }: {
      name: string;
      email: string;
      password: string;
    }): Promise<AuthResult> => {
      try {
        const backend = getBackendClient();
        const trimmedEmail = email.trim();
        const trimmedName = name.trim() || trimmedEmail.split("@")[0] || "User";
        const { data, error } = await backend.auth.signUp.email({
          email: trimmedEmail,
          password,
          name: trimmedName,
        });
        if (error) {
          console.error("Sign up failed", error.code, error.message);
          return { error: formatAuthError(error) };
        }
        if (data?.session?.user) {
          setUser({
            id: data.session.user.id,
            email: data.session.user.email,
            name: data.session.user.name,
          });
          setStatus("authenticated");
          return {};
        }
        if (data?.user) {
          const signInRes = await backend.auth.signIn.email({
            email: trimmedEmail,
            password,
          });
          if (!signInRes.error && (signInRes.data?.user || signInRes.data?.session?.user)) {
            const u = signInRes.data.user ?? signInRes.data.session!.user;
            setUser({ id: u.id, email: u.email, name: u.name });
            setStatus("authenticated");
            return {};
          }
        }
        return {
          notice: "Account created. Check your inbox to verify your email, then sign in.",
        };
      } catch (error) {
        console.error("Sign up error", error);
        return { error: "Cannot reach the authentication server." };
      }
    },
    [],
  );

  const signOut = useCallback(async () => {
    try {
      const backend = getBackendClient();
      await backend.auth.signOut();
    } catch (error) {
      console.error("Sign out error", error);
    } finally {
      setUser(null);
      setStatus("unauthenticated");
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        configured: BACKEND_CONFIGURED,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return value;
}
