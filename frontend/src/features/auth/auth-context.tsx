import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  getAccessToken,
  refreshAccessToken,
  setAccessToken,
  setSessionExpiredHandler,
} from "@/lib/api/client";
import { queryClient } from "@/lib/api/queryClient";
import type { LoginRequest, RegisterRequest, User, UserRole } from "@/lib/api/types";
import { authApi } from "./api";

export type AuthStatus = "loading" | "authenticated" | "anonymous";

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  login: (payload: LoginRequest) => Promise<User>;
  register: (payload: RegisterRequest) => Promise<User>;
  logout: () => Promise<void>;
  reloadUser: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function roleHome(role: UserRole): string {
  switch (role) {
    case "admin":
      return "/admin";
    case "recruiter":
      return "/recruiter";
    default:
      return "/student";
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<User | null>(null);
  const bootstrapped = useRef(false);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setStatus("anonymous");
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(clearSession);
    return () => setSessionExpiredHandler(null);
  }, [clearSession]);

  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;

    async function bootstrap() {
      if (!getAccessToken()) {
        await refreshAccessToken();
      }
      if (!getAccessToken()) {
        setStatus("anonymous");
        return;
      }
      try {
        const current = await authApi.me();
        setUser(current);
        setStatus("authenticated");
      } catch {
        clearSession();
      }
    }

    void bootstrap();
  }, [clearSession]);

  const login = useCallback(async (payload: LoginRequest) => {
    const data = await authApi.login(payload);
    setAccessToken(data.access_token);
    setUser(data.user);
    setStatus("authenticated");
    return data.user;
  }, []);

  const register = useCallback(async (payload: RegisterRequest) => {
    const data = await authApi.register(payload);
    setAccessToken(data.access_token);
    setUser(data.user);
    setStatus("authenticated");
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Client-side state is cleared regardless of the network outcome.
    } finally {
      clearSession();
      queryClient.clear();
    }
  }, [clearSession]);

  const reloadUser = useCallback(async () => {
    try {
      const current = await authApi.me();
      setUser(current);
      setStatus("authenticated");
      return current;
    } catch {
      clearSession();
      return null;
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({ status, user, login, register, logout, reloadUser }),
    [status, user, login, register, logout, reloadUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
