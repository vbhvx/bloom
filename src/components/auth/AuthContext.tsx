"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role?: "USER" | "ADMIN";
  isDemoUser: boolean;
  onboardedAt?: string | null;
  onboardingStep?: number;
  emailVerifiedAt?: string | null;
  plan?: string;
  theme?: string;
  timezone?: string;
  occupation?: string | null;
  organization?: string | null;
  passwordSet?: boolean;
  totpEnabledAt?: string | null;
  emailOtpEnabled?: boolean;
  profile?: {
    preferredCurrency?: string | null;
    locale?: string | null;
    country?: string | null;
    monthlyIncome?: string | number | null;
    monthlyExpenses?: string | number | null;
    currentSavings?: string | number | null;
    riskTolerance?: "CONSERVATIVE" | "MODERATE" | "AGGRESSIVE" | null;
  } | null;
  latestRiskAssessment?: unknown;
}

export interface ProfileUpdate {
  name?: string;
  timezone?: string;
  theme?: "system" | "light" | "dark";
  occupation?: string;
  organization?: string;
  locale?: string;
  preferredCurrency?: string;
  onboardingStep?: number;
  onboarded?: boolean;
}

interface AuthContextType {
  user: UserProfile | null;
  isLoading: boolean;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (update: ProfileUpdate) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Holds the signed-in user for client components. Layouts pass the server-checked user as `initialUser`. */
export function AuthProvider({ children, initialUser = null }: { children: React.ReactNode; initialUser?: UserProfile | null }) {
  const [user, setUser] = useState<UserProfile | null>(initialUser);
  const [isLoading, setIsLoading] = useState(!initialUser);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/me");
      setUser(res.ok ? (await res.json()).user : null);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // Pages outside the signed-in layouts (onboarding) start without a user; fetch it once.
    if (!initialUser) refreshUser();
  }, [initialUser, refreshUser]);

  const updateProfile = async (update: ProfileUpdate) => {
    const res = await fetch("/api/v1/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(update),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error?.message || "Could not save your profile");
    setUser(json.user);
  };

  const logout = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    setUser(null);
    window.location.assign("/login");
  };

  return <AuthContext.Provider value={{ user, isLoading, logout, refreshUser, updateProfile }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
