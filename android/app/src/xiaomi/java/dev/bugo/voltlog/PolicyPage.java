package dev.bugo.voltlog;

import java.io.IOException;
import java.util.concurrent.TimeUnit;
import okhttp3.Call;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.ResponseBody;

// Settings only. Never navigate the Capacitor WebView or share its cookies/JS bridge.
final class PolicyPage {
    private static final OkHttpClient CLIENT = new OkHttpClient.Builder()
            .followRedirects(false)
            .followSslRedirects(false)
            .retryOnConnectionFailure(false)
            .callTimeout(2, TimeUnit.SECONDS)
            .build();
    private static final int LIMIT = 64 * 1024;

    static Call request(String filename) {
        return CLIENT.newCall(new Request.Builder()
                .url("https://tmatedrive.com/" + filename)
                .header("User-Agent", "TMate")
                .header("Accept", "text/html")
                .build());
    }

    // Use the site's article only for the exact policy consented to in this language.
    // Keep local styling and discard everything outside <main>, including third-party code.
    static String read(Response response, String local) throws IOException {
        ResponseBody body = response.body();
        if (response.code() != 200 || body == null || body.contentType() == null
                || !"text".equals(body.contentType().type()) || !"html".equals(body.contentType().subtype())
                || body.contentLength() > LIMIT || body.source().request(LIMIT + 1)) return local;
        String remote = body.string().replace("\r\n", "\n");
        int start = local.indexOf("<main>");
        int end = local.indexOf("</main>", start);
        int from = remote.indexOf("<main>");
        int to = remote.indexOf("</main>", from);
        if (start < 0 || end <= start || from < 0 || to <= from) return local;
        String article = remote.substring(from, to);
        if (!article.replaceAll(">\\s+<", "><").equals(
                local.substring(start, end).replaceAll(">\\s+<", "><"))) return local;
        return local.substring(0, start) + article + local.substring(end);
    }
}
