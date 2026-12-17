package dev.bugo.voltlog;

import android.content.Intent;

public final class XiaomiActivity extends MainActivity {
    @Override
    protected void load() {
        // A restored task may have been created under an older policy.
        if (!PrivacyActivity.accepted(this)) {
            startActivity(new Intent(this, PrivacyActivity.class));
            finish();
            return;
        }
        registerPlugin(XiaomiPrivacyPlugin.class);
        super.load();
    }
}
