package com.myfinance.app;

import android.content.SharedPreferences;
import android.view.WindowManager;
import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;
import androidx.security.crypto.EncryptedSharedPreferences;
import androidx.security.crypto.MasterKeys;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * ตัวเชื่อมระบบความปลอดภัยของ Android:
 * - สแกนลายนิ้วมือ/ใบหน้าผ่าน BiometricPrompt ของระบบ (แอปไม่เห็นและไม่เก็บข้อมูลชีวมิติ)
 * - ที่เก็บข้อมูลเข้ารหัสด้วย Android Keystore (EncryptedSharedPreferences)
 */
@CapacitorPlugin(name = "MfSecurity")
public class SecurityPlugin extends Plugin {
    private static final int AUTH = BiometricManager.Authenticators.BIOMETRIC_WEAK;
    private SharedPreferences prefs;

    private SharedPreferences prefs() throws Exception {
        if (prefs == null) {
            String key = MasterKeys.getOrCreate(MasterKeys.AES256_GCM_SPEC);
            prefs = EncryptedSharedPreferences.create("mf_secure", key, getContext(),
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM);
        }
        return prefs;
    }

    @PluginMethod
    public void biometricStatus(PluginCall call) {
        int r = BiometricManager.from(getContext()).canAuthenticate(AUTH);
        JSObject o = new JSObject();
        o.put("available", r == BiometricManager.BIOMETRIC_SUCCESS);
        o.put("enrolled", r != BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED);
        o.put("hardware", r != BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE && r != BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE);
        o.put("code", r);
        call.resolve(o);
    }

    @PluginMethod
    public void authenticate(PluginCall call) {
        final String title = call.getString("title", "ปลดล็อก MY FINANCE");
        final String subtitle = call.getString("subtitle", "");
        final String cancel = call.getString("cancel", "ใช้ PIN");
        final FragmentActivity act = getActivity();
        act.runOnUiThread(() -> {
            try {
                BiometricPrompt prompt = new BiometricPrompt(act, ContextCompat.getMainExecutor(act), new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                        JSObject o = new JSObject();
                        o.put("ok", true);
                        call.resolve(o);
                    }
                    @Override
                    public void onAuthenticationError(int code, @NonNull CharSequence msg) {
                        JSObject o = new JSObject();
                        o.put("ok", false);
                        o.put("code", code);
                        o.put("message", msg.toString());
                        call.resolve(o);
                    }
                    // onAuthenticationFailed: นิ้ว/ใบหน้าไม่ตรง ระบบให้ลองต่อเอง ไม่ต้องตอบกลับ
                });
                BiometricPrompt.PromptInfo.Builder b = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title)
                    .setNegativeButtonText(cancel)
                    .setAllowedAuthenticators(AUTH)
                    .setConfirmationRequired(false);
                if (!subtitle.isEmpty()) b.setSubtitle(subtitle);
                prompt.authenticate(b.build());
            } catch (Exception e) {
                call.reject("biometric_failed", e);
            }
        });
    }

    /** ซ่อนเนื้อหาในหน้ารายการแอปล่าสุด และกันจับภาพหน้าจอ (FLAG_SECURE) */
    @PluginMethod
    public void setPrivacy(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", true));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            call.resolve();
        });
    }

    @PluginMethod
    public void secureGet(PluginCall call) {
        try {
            JSObject o = new JSObject();
            o.put("value", prefs().getString(call.getString("key", ""), null));
            call.resolve(o);
        } catch (Exception e) { call.reject("storage_failed", e); }
    }

    @PluginMethod
    public void secureSet(PluginCall call) {
        try {
            String k = call.getString("key", ""), v = call.getString("value");
            SharedPreferences.Editor ed = prefs().edit();
            if (v == null) ed.remove(k); else ed.putString(k, v);
            ed.apply();
            call.resolve();
        } catch (Exception e) { call.reject("storage_failed", e); }
    }
}
