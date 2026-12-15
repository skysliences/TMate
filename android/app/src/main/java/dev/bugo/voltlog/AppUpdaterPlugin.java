package dev.bugo.voltlog;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void getAppInfo(PluginCall call) {
        try {
            Context context = getContext();
            PackageManager pm = context.getPackageManager();
            PackageInfo info = pm.getPackageInfo(context.getPackageName(), 0);
            long buildNumber = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? info.getLongVersionCode()
                    : info.versionCode;
            JSObject result = new JSObject();
            result.put("version", info.versionName != null ? info.versionName : "1.0.0");
            result.put("buildNumber", buildNumber);
            result.put("packageName", context.getPackageName());
            call.resolve(result);
        } catch (Exception e) {
            call.reject("无法读取应用版本信息", e);
        }
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String rawUrl = call.getString("url", "").trim();
        String expectedSha256 = call.getString("sha256", "").trim().toLowerCase(Locale.ROOT);
        String fileName = call.getString("fileName", "tmate-update.apk").replaceAll("[^a-zA-Z0-9._-]", "_");
        if (!fileName.endsWith(".apk")) {
            fileName = fileName + ".apk";
        }
        if (rawUrl.isEmpty() || (!rawUrl.startsWith("https://") && !rawUrl.startsWith("http://"))) {
            call.reject("更新包下载地址无效", "TMATE_APK_ADDRESS");
            return;
        }

        Context context = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && !context.getPackageManager().canRequestPackageInstalls()) {
            Intent permIntent = new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + context.getPackageName())
            );
            permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(permIntent);
            JSObject res = new JSObject();
            res.put("status", "permission_required");
            call.resolve(res);
            return;
        }

        final String finalFileName = fileName;
        executor.execute(() -> {
            HttpURLConnection connection = null;
            File targetFile = null;
            try {
                File updateDir = new File(context.getCacheDir(), "updates");
                if (!updateDir.exists() && !updateDir.mkdirs()) {
                    call.reject("无法创建更新缓存目录", "TMATE_APK_CACHE");
                    return;
                }
                targetFile = new File(updateDir, finalFileName);
                if (targetFile.exists()) {
                    targetFile.delete();
                }

                URL url = new URL(rawUrl);
                connection = (HttpURLConnection) url.openConnection();
                connection.setInstanceFollowRedirects(true);
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(30000);
                connection.connect();

                int code = connection.getResponseCode();
                if (code < 200 || code >= 300) {
                    JSObject errorData = new JSObject();
                    errorData.put("status", code);
                    call.reject("安装包下载失败", "TMATE_APK_HTTP", errorData);
                    return;
                }

                long totalBytes = connection.getContentLengthLong();
                long downloadedBytes = 0;
                int lastPercent = -1;
                MessageDigest digest = !expectedSha256.isEmpty()
                        ? MessageDigest.getInstance("SHA-256")
                        : null;

                try (InputStream in = new BufferedInputStream(connection.getInputStream());
                     FileOutputStream out = new FileOutputStream(targetFile)) {
                    byte[] buffer = new byte[16384];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        if (digest != null) {
                            digest.update(buffer, 0, read);
                        }
                        downloadedBytes += read;
                        int percent = totalBytes > 0
                                ? (int) Math.min(100, (downloadedBytes * 100) / totalBytes)
                                : 0;
                        if (percent != lastPercent) {
                            lastPercent = percent;
                            JSObject progress = new JSObject();
                            progress.put("progress", percent);
                            progress.put("downloadedBytes", downloadedBytes);
                            progress.put("totalBytes", totalBytes);
                            notifyListeners("downloadProgress", progress);
                        }
                    }
                    out.flush();
                }

                if (digest != null) {
                    String actualSha = bytesToHex(digest.digest());
                    if (!actualSha.equals(expectedSha256)) {
                        targetFile.delete();
                        call.reject("安装包 SHA-256 校验失败，已中止安装", "TMATE_APK_CHECKSUM");
                        return;
                    }
                }

                Uri apkUri = FileProvider.getUriForFile(
                        context,
                        context.getPackageName() + ".fileprovider",
                        targetFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(installIntent);

                JSObject result = new JSObject();
                result.put("status", "installing");
                call.resolve(result);
            } catch (Exception e) {
                if (targetFile != null && targetFile.exists()) {
                    targetFile.delete();
                }
                call.reject("下载或安装更新失败", "TMATE_APK_INSTALL", e);
            } finally {
                if (connection != null) {
                    connection.disconnect();
                }
            }
        });
    }

    private static String bytesToHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(String.format(Locale.ROOT, "%02x", b));
        }
        return sb.toString();
    }
}
