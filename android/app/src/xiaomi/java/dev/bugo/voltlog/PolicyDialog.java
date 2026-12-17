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

import okhttp3.Call;
import okhttp3.Callback;
import okhttp3.Response;

final class PolicyDialog {
    private final Activity activity;
    private final PrivacyLocale locale;
    private final String local;
    private final WebView page;
    private final AlertDialog dialog;
    private final Call request;
    private boolean loaded;
    private final Runnable fallback = () -> display(null);

    PolicyDialog(Activity activity, PrivacyLocale locale) throws IOException {
        this.activity = activity;
        this.locale = locale;
        local = PrivacyActivity.readAsset(activity, "policy-web/" + locale.filename);
        request = PolicyPage.request(locale.filename);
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
                    request.cancel();
                    page.removeCallbacks(fallback);
                    frame.removeView(page);
                    page.destroy();
                }).create();
    }

    void show() {
        dialog.show();
        // Bound the wait even during DNS resolution. Never reset the reader's scroll on a late reply.
        page.postDelayed(fallback, 1500);
        request.enqueue(new Callback() {
            @Override
            public void onFailure(Call call, IOException error) {
                activity.runOnUiThread(fallback);
            }

            @Override
            public void onResponse(Call call, Response response) {
                try (Response closeable = response) {
                    String html = PolicyPage.read(closeable, local);
                    activity.runOnUiThread(() -> display(html));
                } catch (IOException | IllegalArgumentException error) {
                    activity.runOnUiThread(fallback);
                }
            }
        });
    }

    private void display(String html) {
        if (loaded || !dialog.isShowing() || activity.isFinishing() || activity.isDestroyed()) return;
        loaded = true;
        page.removeCallbacks(fallback);
        if (html == null) request.cancel();
        page.loadDataWithBaseURL("https://tmatedrive.com/", html == null ? local : html,
                "text/html", "UTF-8", null);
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
