package dev.bugo.voltlog;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.widget.Toast;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;

@CapacitorPlugin(name = "XiaomiPrivacy")
public final class XiaomiPrivacyPlugin extends Plugin {
    private PolicyDialog policy;

    @Override
    protected void handleOnDestroy() {
        if (policy != null) policy.dismiss();
        super.handleOnDestroy();
    }

    @PluginMethod
    public void showPolicy(PluginCall call) {
        Activity activity = getActivity();
        PrivacyLocale locale = PrivacyLocale.resolve(activity, call.getString("language"));
        activity.runOnUiThread(() -> {
            try {
                if (!PrivacyActivity.accepted(activity) || activity.isFinishing() || activity.isDestroyed()) {
                    call.reject(locale.text(R.string.privacy_error));
                    return;
                }
                if (policy != null) policy.dismiss();
                policy = new PolicyDialog(activity, locale);
                policy.show();
                call.resolve();
            } catch (IOException error) {
                Toast.makeText(activity, locale.text(R.string.privacy_error), Toast.LENGTH_LONG).show();
                call.reject(locale.text(R.string.privacy_error));
            }
        });
    }

    @PluginMethod
    public void requestVehicleAccess(PluginCall call) {
        Activity activity = getActivity();
        PrivacyLocale locale = PrivacyLocale.resolve(activity, call.getString("language"));
        activity.runOnUiThread(() -> {
            SharedPreferences preferences = PrivacyActivity.consent(activity);
            if (!PrivacyActivity.accepted(activity)) {
                respond(call, false);
            } else if (preferences.getBoolean("vehicle", false)) {
                respond(call, true);
            } else {
                new AlertDialog.Builder(activity)
                        .setTitle(locale.text(R.string.privacy_vehicle_title))
                        .setMessage(locale.text(R.string.privacy_vehicle_copy))
                        .setNegativeButton(locale.text(R.string.privacy_decline), (dialog, which) -> respond(call, false))
                        .setOnCancelListener(dialog -> respond(call, false))
                        .setPositiveButton(locale.text(R.string.privacy_accept), (dialog, which) -> {
                            preferences.edit().putBoolean("vehicle", true).apply();
                            respond(call, true);
                        }).show();
            }
        });
    }

    private void respond(PluginCall call, boolean allowed) {
        JSObject result = new JSObject();
        result.put("allowed", allowed);
        call.resolve(result);
    }
}
