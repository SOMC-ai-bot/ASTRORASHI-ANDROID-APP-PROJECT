# Add project specific ProGuard rules here.
# Keep Capacitor native bridge plugin & AdMob/UMP/Play Billing classes in release builds

-keep class com.astronex.app.ads.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
}
-keep class com.google.android.gms.ads.** { *; }
-keep class com.google.android.ump.** { *; }
-keep class com.android.billingclient.** { *; }
