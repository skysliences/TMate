package dev.bugo.voltlog;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.view.Gravity;
import android.view.View;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ProgressBar;

import java.io.IOException;

final class PolicyDialog {
    private final Activity activity;
    private final PrivacyLocale locale;
    private final String local;
    private final WebView page;
    private final AlertDialog dialog;

    PolicyDialog(Activity activity, PrivacyLocale locale) throws IOException {
        this.activity = activity;
        this.locale = locale;
        local = PrivacyActivity.readAsset(activity, "policy-web/" + locale.filename);
        page = new WebView(activity);
        page.getSettings().setAllowFileAccess(false);
        page.getSettings().setAllowContentAccess(false);
        page.getSettings().setBlockNetworkLoads(true);
        page.getSettings().setJavaScriptEnabled(false);
        FrameLayout frame = new FrameLayout(activity);
        frame.addView(page);
        ProgressBar progress = new ProgressBar(activity);
        frame.addView(progress, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
        page.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                progress.setVisibility(View.GONE);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest navigation) {
                if (navigation.hasGesture() && "mailto".equals(navigation.getUrl().getScheme())) {
                    try {
                        activity.startActivity(new Intent(Intent.ACTION_SENDTO, navigation.getUrl()));
                    } catch (ActivityNotFoundException ignored) {
                        // The address remains selectable even if no mail app is installed.
                    }
                }
                return true;
            }
        });
        dialog = new AlertDialog.Builder(activity, android.R.style.Theme_Material_Light_Dialog_Alert)
                .setView(frame)
                .setPositiveButton(locale.text(R.string.privacy_close), null)
                .setNegativeButton(locale.text(R.string.privacy_withdraw), (d, which) -> confirmWithdrawal())
                .setOnDismissListener(d -> {
                    frame.removeView(page);
                    page.destroy();
                }).create();
    }

    void show() {
        dialog.show();
        page.loadDataWithBaseURL(null, local, "text/html", "UTF-8", null);
    }

    void dismiss() {
        dialog.dismiss();
    }

    private void confirmWithdrawal() {
        new AlertDialog.Builder(activity)
                .setMessage(locale.text(R.string.privacy_confirm))
                .setNegativeButton(locale.text(R.string.privacy_cancel), null)
                .setPositiveButton(locale.text(R.string.privacy_withdraw), (confirm, button) -> {
                    PrivacyActivity.consent(activity).edit().clear().apply();
                    activity.finishAndRemoveTask();
                }).show();
    }
}
