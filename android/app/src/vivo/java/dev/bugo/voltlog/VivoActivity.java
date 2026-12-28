package dev.bugo.voltlog;

import android.content.Intent;

public final class VivoActivity extends MainActivity {
    @Override
    protected void load() {
        // A restored task may have been created under an older policy.
        if (!PrivacyActivity.accepted(this)) {
            startActivity(new Intent(this, PrivacyActivity.class));
            finish();
            return;
        }
        registerPlugin(VivoPrivacyPlugin.class);
        if (BuildConfig.VIVO && !BuildConfig.AMAP_TEST) registerPlugin(VivoMapPlugin.class);
        super.load();
    }
}
