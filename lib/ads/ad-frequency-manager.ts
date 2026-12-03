'use client';

import { AdMobConfig } from './admob-config';
import { FrequencyStatusResult, getNativeAstroAdsPlugin } from './native-bridge';

const STORAGE_KEY = 'astrorashi_ad_frequency_state_v1';

interface StoredFrequencyState {
  lastShownAtMs: number;
  dailyDate: string;
  dailyCount: number;
  minIntervalMs: number;
  maxPerDay: number;
}

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

class AdFrequencyManagerImpl {
  private readonly launchAtMs = Date.now();
  private lastAuthAtMs = 0;
  private isShowing = false;
  private minIntervalMs: number = AdMobConfig.DEFAULT_INTERSTITIAL_MIN_INTERVAL_MS;
  private maxPerDay: number = AdMobConfig.DEFAULT_INTERSTITIAL_MAX_PER_DAY;

  private readState(): StoredFrequencyState {
    const today = getTodayDateKey();
    const fallback: StoredFrequencyState = {
      lastShownAtMs: 0,
      dailyDate: today,
      dailyCount: 0,
      minIntervalMs: this.minIntervalMs,
      maxPerDay: this.maxPerDay,
    };
    if (typeof window === 'undefined') return fallback;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<StoredFrequencyState>;
      const sameDay = parsed.dailyDate === today;
      return {
        lastShownAtMs: typeof parsed.lastShownAtMs === 'number' ? parsed.lastShownAtMs : 0,
        dailyDate: today,
        dailyCount: sameDay && typeof parsed.dailyCount === 'number' ? parsed.dailyCount : 0,
        minIntervalMs:
          typeof parsed.minIntervalMs === 'number' ? parsed.minIntervalMs : this.minIntervalMs,
        maxPerDay: typeof parsed.maxPerDay === 'number' ? parsed.maxPerDay : this.maxPerDay,
      };
    } catch {
      return fallback;
    }
  }

  private writeState(next: StoredFrequencyState) {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }

  async configure(minIntervalMs: number, maxPerDay: number): Promise<void> {
    this.minIntervalMs = Math.max(60_000, minIntervalMs);
    this.maxPerDay = Math.max(0, maxPerDay);

    const current = this.readState();
    this.writeState({
      ...current,
      minIntervalMs: this.minIntervalMs,
      maxPerDay: this.maxPerDay,
    });

    const plugin = getNativeAstroAdsPlugin();
    if (plugin) {
      await plugin
        .configureFrequency({
          minIntervalMs: this.minIntervalMs,
          maxPerDay: this.maxPerDay,
        })
        .catch(() => {});
    }
  }

  recordAuthTransition(): void {
    this.lastAuthAtMs = Date.now();
    const plugin = getNativeAstroAdsPlugin();
    if (plugin) {
      plugin.recordAuthTransition().catch(() => {});
    }
  }

  setAdShowing(showing: boolean): void {
    this.isShowing = showing;
  }

  canShowInterstitial(): { allowed: boolean; reason: string } {
    const now = Date.now();
    if (this.isShowing) {
      return { allowed: false, reason: 'interstitial_already_showing' };
    }
    if (now - this.launchAtMs < AdMobConfig.POST_LAUNCH_GRACE_PERIOD_MS) {
      return { allowed: false, reason: 'post_launch_grace_period' };
    }
    if (this.lastAuthAtMs > 0 && now - this.lastAuthAtMs < AdMobConfig.POST_AUTH_GRACE_PERIOD_MS) {
      return { allowed: false, reason: 'post_auth_grace_period' };
    }

    const state = this.readState();
    if (state.lastShownAtMs > 0 && now - state.lastShownAtMs < state.minIntervalMs) {
      return { allowed: false, reason: 'cooldown_active' };
    }
    if (state.dailyCount >= state.maxPerDay) {
      return { allowed: false, reason: 'daily_cap_reached' };
    }

    return { allowed: true, reason: 'eligible' };
  }

  recordInterstitialShown(): void {
    const current = this.readState();
    this.writeState({
      ...current,
      lastShownAtMs: Date.now(),
      dailyDate: getTodayDateKey(),
      dailyCount: current.dailyCount + 1,
    });
  }

  async getStatus(): Promise<FrequencyStatusResult> {
    const plugin = getNativeAstroAdsPlugin();
    if (plugin) {
      try {
        return await plugin.getFrequencyStatus();
      } catch {
        // Fallback to local state
      }
    }
    const state = this.readState();
    const check = this.canShowInterstitial();
    const elapsed = state.lastShownAtMs > 0 ? Date.now() - state.lastShownAtMs : state.minIntervalMs;
    return {
      allowed: check.allowed,
      reason: check.reason,
      todayShownCount: state.dailyCount,
      maxPerDay: state.maxPerDay,
      minIntervalMs: state.minIntervalMs,
      millisUntilNextEligible: Math.max(0, state.minIntervalMs - elapsed),
      interstitialReady: false,
    };
  }
}

export const AdFrequencyManager = new AdFrequencyManagerImpl();
