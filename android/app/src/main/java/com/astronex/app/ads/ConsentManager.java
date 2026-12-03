package com.astronex.app.ads;

import android.app.Activity;
import android.content.Context;
import android.util.Log;

import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;

/**
 * Manages privacy consent using Google's User Messaging Platform (UMP) SDK.
 * Refreshes consent state at launch, supports privacy options forms where required,
 * and gates all ad requests behind ConsentInformation.canRequestAds().
 */
public class ConsentManager {

    private static final String TAG = "AstroConsentManager";
    private final ConsentInformation consentInformation;
    private volatile boolean initializedOnce = false;

    public interface ConsentCallback {
        void onComplete(boolean canRequestAds, boolean privacyOptionsRequired, String errorMessage);
    }

    public ConsentManager(Context context) {
        this.consentInformation = UserMessagingPlatform.getConsentInformation(context.getApplicationContext());
    }

    /**
     * Refreshes UMP consent status at launch and presents the consent form if required.
     */
    public void refreshConsent(Activity activity, ConsentCallback callback) {
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            if (callback != null) {
                callback.onComplete(canRequestAds(), isPrivacyOptionsRequired(), "Activity unavailable");
            }
            return;
        }

        ConsentRequestParameters params = new ConsentRequestParameters.Builder()
                .setTagForUnderAgeOfConsent(false)
                .build();

        consentInformation.requestConsentInfoUpdate(
                activity,
                params,
                () -> {
                    initializedOnce = true;
                    UserMessagingPlatform.loadAndShowConsentFormIfRequired(
                            activity,
                            loadAndShowError -> {
                                String err = loadAndShowError != null ? loadAndShowError.getMessage() : null;
                                if (err != null) {
                                    Log.w(TAG, "UMP consent form warning: " + err);
                                }
                                if (callback != null) {
                                    callback.onComplete(canRequestAds(), isPrivacyOptionsRequired(), err);
                                }
                            }
                    );
                },
                requestConsentError -> {
                    initializedOnce = true;
                    String msg = requestConsentError != null ? requestConsentError.getMessage() : "Consent update failed";
                    Log.w(TAG, "UMP requestConsentInfoUpdate failed: " + msg);
                    if (callback != null) {
                        callback.onComplete(canRequestAds(), isPrivacyOptionsRequired(), msg);
                    }
                }
        );
    }

    /**
     * Presents the privacy options form (e.g. GDPR/EEA settings) from Profile -> Privacy Preferences.
     */
    public void showPrivacyOptionsForm(Activity activity, ConsentCallback callback) {
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            if (callback != null) {
                callback.onComplete(canRequestAds(), isPrivacyOptionsRequired(), "Activity unavailable");
            }
            return;
        }

        UserMessagingPlatform.showPrivacyOptionsForm(
                activity,
                formError -> {
                    String err = formError != null ? formError.getMessage() : null;
                    if (callback != null) {
                        callback.onComplete(canRequestAds(), isPrivacyOptionsRequired(), err);
                    }
                }
        );
    }

    public boolean canRequestAds() {
        return consentInformation.canRequestAds();
    }

    public boolean isPrivacyOptionsRequired() {
        return consentInformation.getPrivacyOptionsRequirementStatus()
                == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
    }

    public boolean hasCheckedConsent() {
        return initializedOnce;
    }
}
