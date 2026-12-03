package com.astronex.app.ads;

import android.content.Context;
import android.content.SharedPreferences;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Thread-safe interstitial frequency capping manager.
 * Enforces:
 * - Minimum cooldown interval between interstitials (default: 5 minutes, configurable)
 * - Maximum daily interstitial cap per user (default: 3/day, configurable)
 * - Launch grace period (never show immediately on app launch)
 * - Auth grace period (never show immediately after login/registration)
 * - Active display lock (never show duplicate or overlapping interstitials)
 */
public class AdFrequencyManager {

    private static final String PREFS_NAME = "astrorashi_ad_frequency_prefs";
    private static final String KEY_LAST_SHOWN_MS = "last_interstitial_shown_ms";
    private static final String KEY_DAILY_COUNT = "daily_interstitial_count";
    private static final String KEY_DAILY_DATE = "daily_interstitial_date";
    private static final String KEY_MIN_INTERVAL_MS = "config_min_interval_ms";
    private static final String KEY_MAX_PER_DAY = "config_max_per_day";

    private final SharedPreferences prefs;
    private final long launchTimestampMs;
    private volatile long lastAuthTimestampMs = 0L;
    private volatile boolean isAdShowing = false;
    private volatile boolean isNavigationLocked = false;

    public static class EligibilityResult {
        public final boolean allowed;
        public final String reason;

        public EligibilityResult(boolean allowed, String reason) {
            this.allowed = allowed;
            this.reason = reason;
        }
    }

    public AdFrequencyManager(Context context) {
        this.prefs = context.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        this.launchTimestampMs = System.currentTimeMillis();
    }

    public synchronized void configure(long minIntervalMs, int maxPerDay) {
        long safeInterval = Math.max(60_000L, minIntervalMs);
        int safeMaxPerDay = Math.max(0, maxPerDay);
        prefs.edit()
                .putLong(KEY_MIN_INTERVAL_MS, safeInterval)
                .putInt(KEY_MAX_PER_DAY, safeMaxPerDay)
                .apply();
    }

    public long getMinIntervalMs() {
        return prefs.getLong(KEY_MIN_INTERVAL_MS, AdMobConfig.DEFAULT_INTERSTITIAL_MIN_INTERVAL_MS);
    }

    public int getMaxPerDay() {
        return prefs.getInt(KEY_MAX_PER_DAY, AdMobConfig.DEFAULT_INTERSTITIAL_MAX_PER_DAY);
    }

    public void recordAuthTransition() {
        this.lastAuthTimestampMs = System.currentTimeMillis();
    }

    public void setAdShowing(boolean showing) {
        this.isAdShowing = showing;
    }

    public boolean isAdShowing() {
        return isAdShowing;
    }

    public synchronized EligibilityResult canShowInterstitial() {
        long now = System.currentTimeMillis();

        if (isAdShowing) {
            return new EligibilityResult(false, "interstitial_already_showing");
        }
        if (isNavigationLocked) {
            return new EligibilityResult(false, "navigation_transition_in_flight");
        }
        if (now - launchTimestampMs < AdMobConfig.POST_LAUNCH_GRACE_PERIOD_MS) {
            return new EligibilityResult(false, "post_launch_grace_period");
        }
        if (lastAuthTimestampMs > 0L && (now - lastAuthTimestampMs < AdMobConfig.POST_AUTH_GRACE_PERIOD_MS)) {
            return new EligibilityResult(false, "post_auth_grace_period");
        }

        long minInterval = getMinIntervalMs();
        long lastShown = prefs.getLong(KEY_LAST_SHOWN_MS, 0L);
        if (lastShown > 0L && (now - lastShown) < minInterval) {
            return new EligibilityResult(false, "cooldown_active");
        }

        int dailyCount = getDailyCountInternal(now);
        int maxPerDay = getMaxPerDay();
        if (dailyCount >= maxPerDay) {
            return new EligibilityResult(false, "daily_cap_reached");
        }

        return new EligibilityResult(true, "eligible");
    }

    public synchronized void recordInterstitialShown() {
        long now = System.currentTimeMillis();
        String todayKey = formatDateKey(now);
        int currentCount = getDailyCountInternal(now);
        prefs.edit()
                .putLong(KEY_LAST_SHOWN_MS, now)
                .putString(KEY_DAILY_DATE, todayKey)
                .putInt(KEY_DAILY_COUNT, currentCount + 1)
                .apply();
    }

    public synchronized int getTodayShownCount() {
        return getDailyCountInternal(System.currentTimeMillis());
    }

    public synchronized long getMillisUntilNextEligible() {
        long now = System.currentTimeMillis();
        long lastShown = prefs.getLong(KEY_LAST_SHOWN_MS, 0L);
        if (lastShown <= 0L) return 0L;
        long elapsed = now - lastShown;
        long remaining = getMinIntervalMs() - elapsed;
        return Math.max(0L, remaining);
    }

    private int getDailyCountInternal(long nowMs) {
        String todayKey = formatDateKey(nowMs);
        String storedDate = prefs.getString(KEY_DAILY_DATE, "");
        if (!todayKey.equals(storedDate)) {
            return 0;
        }
        return prefs.getInt(KEY_DAILY_COUNT, 0);
    }

    private String formatDateKey(long timeMs) {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(timeMs));
    }
}
