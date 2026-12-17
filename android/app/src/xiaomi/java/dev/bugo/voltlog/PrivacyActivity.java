package dev.bugo.voltlog;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.util.Base64;
import android.widget.Toast;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

// Deliberately independent of Capacitor. No WebView or app plugins on first launch.
public final class PrivacyActivity extends Activity {
    private AlertDialog prompt;

    static SharedPreferences consent(Context context) {
        return context.getSharedPreferences("tmate-privacy", MODE_PRIVATE);
    }

    static String readAsset(Context context, String asset) throws IOException {
        try (BufferedReader in = new BufferedReader(new InputStreamReader(
                context.getAssets().open(asset), StandardCharsets.UTF_8))) {
            StringBuilder text = new StringBuilder();
            char[] buffer = new char[2048];
            int count;
            while ((count = in.read(buffer)) != -1) text.append(buffer, 0, count);
            return text.toString();
        }
    }

    private static String policy(Context context, String asset) throws IOException {
        String text = readAsset(context, asset);
        if (text.indexOf("\n\n") < 1) throw new IOException("Incomplete policy");
        return text;
    }

    // Consent is tied to the canonical policy, independent of the display language.
    private static String revision(Context context) throws IOException {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(
                    policy(context, "privacy.txt").getBytes(StandardCharsets.UTF_8));
            return Base64.encodeToString(hash, Base64.NO_WRAP);
        } catch (NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
    }

    static boolean accepted(Context context) {
        try {
            return revision(context).equals(consent(context).getString("accepted", null));
        } catch (IOException error) {
            return false;
        }
    }

    static AlertDialog.Builder policyDialog(Activity activity, PrivacyLocale locale) throws IOException {
        String[] parts = policy(activity, locale.asset).trim().split("\n\n", 2);
        return new AlertDialog.Builder(activity, android.R.style.Theme_Material_Light_Dialog_Alert)
                .setTitle(parts[0]).setMessage(parts[1]);
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (accepted(this)) {
            enterApp();
            return;
        }
        PrivacyLocale locale = PrivacyLocale.resolve(this, null);
        try {
            String current = revision(this);
            prompt = policyDialog(this, locale)
                    .setNegativeButton(locale.text(R.string.privacy_decline), (dialog, which) -> finishAndRemoveTask())
                    .setPositiveButton(locale.text(R.string.privacy_accept), (dialog, which) -> {
                        consent(this).edit().clear().putString("accepted", current).apply();
                        enterApp();
                    })
                    .setOnCancelListener(dialog -> finishAndRemoveTask())
                    .show();
            prompt.setCanceledOnTouchOutside(false);
        } catch (IOException error) {
            Toast.makeText(this, locale.text(R.string.privacy_error), Toast.LENGTH_LONG).show();
            finishAndRemoveTask();
        }
    }

    private void enterApp() {
        startActivity(new Intent(this, XiaomiActivity.class));
        finish();
    }

    @Override
    protected void onDestroy() {
        if (prompt != null) prompt.dismiss();
        super.onDestroy();
    }
}
