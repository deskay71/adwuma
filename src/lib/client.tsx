"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { Profile, Settings, Application, Stats, JobType } from "./types";

export class ApiError extends Error {
  status: number;
  payload: any;
  constructor(message: string, status: number, payload?: any) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const isForm = options.body instanceof FormData;
  const res = await fetch(path, {
    ...options,
    headers: {
      ...(isForm ? {} : { "Content-Type": "application/json" }),
      ...(options.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data?.error ?? `Request failed (${res.status})`, res.status, data);
  }
  return data as T;
}

/* ------------------------------------------------------------------ */

let profileCache: { profile: Profile; settings: Settings | null } | null = null;

export function clearProfileCache() {
  profileCache = null;
}

export async function fetchProfile(): Promise<{ profile: Profile; settings: Settings | null }> {
  if (profileCache) return profileCache;
  const data = await api<{ profile: Profile; settings: Settings | null }>("/api/profile");
  profileCache = { profile: data.profile, settings: data.settings };
  return profileCache;
}

export function useProfile() {
  const [state, setState] = useState<{
    profile: Profile | null;
    settings: Settings | null;
    loading: boolean;
    error: string | null;
  }>({ profile: null, settings: null, loading: true, error: null });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fetchProfile();
      setState({ ...data, loading: false, error: null });
    } catch (e) {
      setState({ profile: null, settings: null, loading: false, error: (e as Error).message });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const setProfile = useCallback((profile: Profile) => {
    profileCache = { profile, settings: profileCache?.settings ?? null };
    setState((s) => ({ ...s, profile }));
  }, []);

  const setSettings = useCallback((settings: Settings) => {
    profileCache = { profile: profileCache?.profile as Profile, settings };
    setState((s) => ({ ...s, settings }));
  }, []);

  return { ...state, reload: load, setProfile, setSettings };
}

/* ------------------------------------------------------------------ */

export function useApplications(filter: { status?: string; q?: string } = {}) {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filter.status) params.set("status", filter.status);
      if (filter.q) params.set("q", filter.q);
      const data = await api<{ applications: Application[] }>(`/api/applications?${params}`);
      setApplications(data.applications);
    } catch {
      setApplications([]);
    } finally {
      setLoading(false);
    }
  }, [filter.status, filter.q]);

  useEffect(() => {
    void load();
  }, [load]);

  return { applications, loading, reload: load, setApplications };
}

export function useStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await api<{ stats: Stats }>("/api/stats");
      setStats(data.stats);
    } catch {
      setStats(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { stats, loading, reload: load };
}

export const JOB_TYPE_OPTIONS: { value: JobType; label: string; hint: string }[] = [
  { value: "remote", label: "Remote", hint: "Work from anywhere" },
  { value: "onsite", label: "On-site in Ghana", hint: "Accra, Kumasi, Tema…" },
  { value: "hybrid", label: "Hybrid", hint: "A mix of both" },
];
