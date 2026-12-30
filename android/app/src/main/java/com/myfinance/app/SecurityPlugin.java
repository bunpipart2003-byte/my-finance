package com.myfinance.app;

import android.content.SharedPreferences;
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

    /** กันแคปหน้าจอ/อัดหน้าจอ (FLAG_SECURE) เปิดปิดได้จากตั้งค่า ค่าเริ่มต้นปิด จำค่าไว้และใช้ตั้งแต่เปิดแอป */
    @Override
    public void load() {
        boolean on = getContext().getSharedPreferences("mf_plain", 0).getBoolean("screen_guard", false);
        applyGuard(on);
    }
    private void applyGuard(boolean on) {
        if (getActivity() == null) return;
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
            else getActivity().getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
        });
    }
    @PluginMethod
    public void setScreenGuard(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getContext().getSharedPreferences("mf_plain", 0).edit().putBoolean("screen_guard", on).apply();
        applyGuard(on);
        JSObject o = new JSObject(); o.put("on", on); call.resolve(o);
    }
    @PluginMethod
    public void getScreenGuard(PluginCall call) {
        JSObject o = new JSObject(); o.put("on", getContext().getSharedPreferences("mf_plain", 0).getBoolean("screen_guard", false)); call.resolve(o);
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

    /** อัปเดตวิดเจ็ตหน้าจอหลัก (ข้อความที่จัดรูปแบบแล้วจากแอป) */
    @PluginMethod
    public void updateWidget(PluginCall call) {
        getContext().getSharedPreferences(BalanceWidget.PREFS, android.content.Context.MODE_PRIVATE).edit()
            .putString("balance", call.getString("balance", "-"))
            .putString("debt", call.getString("debt", "-"))
            .putString("updated", call.getString("updated", ""))
            .apply();
        BalanceWidget.refreshAll(getContext());
        call.resolve();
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
