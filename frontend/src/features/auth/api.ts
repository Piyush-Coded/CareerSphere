import { api } from "@/lib/api/client";
import type {
  ChangePasswordRequest,
  LoginRequest,
  MessageResponse,
  RegisterRequest,
  TokenResponse,
  User,
} from "@/lib/api/types";

export const authApi = {
  async login(payload: LoginRequest): Promise<TokenResponse> {
    const { data } = await api.post<TokenResponse>("/auth/login", payload, {
      skipAuthRefresh: true,
    });
    return data;
  },

  async register(payload: RegisterRequest): Promise<TokenResponse> {
    const { data } = await api.post<TokenResponse>("/auth/register", payload, {
      skipAuthRefresh: true,
    });
    return data;
  },

  async me(): Promise<User> {
    const { data } = await api.get<User>("/auth/me");
    return data;
  },

  async logout(): Promise<MessageResponse> {
    const { data } = await api.post<MessageResponse>("/auth/logout", null, {
      headers: { "X-Requested-With": "XMLHttpRequest" },
      skipAuthRefresh: true,
    });
    return data;
  },

  async changePassword(payload: ChangePasswordRequest): Promise<MessageResponse> {
    const { data } = await api.post<MessageResponse>("/auth/change-password", payload);
    return data;
  },

  async updateAccount(full_name: string): Promise<User> {
    const { data } = await api.patch<User>("/auth/me", { full_name });
    return data;
  },
};
