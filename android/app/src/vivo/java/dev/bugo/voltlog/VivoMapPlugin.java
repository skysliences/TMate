package dev.bugo.voltlog;

import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.DataInputStream;
import java.io.IOException;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import okhttp3.HttpUrl;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.ResponseBody;
import okio.ByteString;

/** Only accept viewport coordinates. Neither the Key nor a remote URL crosses the bridge. */
@CapacitorPlugin(name = "VivoMap")
public final class VivoMapPlugin extends Plugin {
    private static final int MAX_BYTES = 2 * 1024 * 1024;
    private final OkHttpClient client = new OkHttpClient.Builder()
            .followRedirects(false).retryOnConnectionFailure(false)
            .callTimeout(12, TimeUnit.SECONDS).build();

    private String mapKey() throws IOException {
        try (DataInputStream in = new DataInputStream(getContext().getAssets().open("vivo-map.bin"))) {
            byte[] bytes = new byte[16];
            in.readFully(bytes);
            return ByteString.of(bytes).hex();
        }
    }

    @PluginMethod
    public void image(PluginCall call) {
        Double x = call.getDouble("longitude");
        Double y = call.getDouble("latitude");
        Integer zoom = call.getInt("zoom");
        if (!BuildConfig.VIVO || BuildConfig.AMAP_TEST || !PrivacyActivity.accepted(getContext())
                || x == null || y == null || !Double.isFinite(x) || !Double.isFinite(y)
                || Math.abs(x) > 180 || Math.abs(y) > 85.052 || zoom == null || zoom < 3 || zoom > 17) {
            call.reject("MAP_UNAVAILABLE");
            return;
        }
        try {
            HttpUrl url = new HttpUrl.Builder().scheme("https").host("restapi.amap.com")
                    .addPathSegments("v3/staticmap")
                    .addQueryParameter("location", String.format(Locale.US, "%.6f,%.6f", x, y))
                    .addQueryParameter("zoom", zoom.toString())
                    .addQueryParameter("size", "640*360").addQueryParameter("scale", "1")
                    .addQueryParameter("traffic", "0").addQueryParameter("key", mapKey()).build();
            Request request = new Request.Builder().url(url).header("Cache-Control", "no-store").build();
            try (Response res = client.newCall(request).execute()) {
                ResponseBody body = res.body();
                if (res.isSuccessful() && body != null && body.contentType() != null
                        && body.contentType().type().equals("image")
                        && body.contentLength() <= MAX_BYTES && !body.source().request(MAX_BYTES + 1L)) {
                    JSObject output = new JSObject();
                    output.put("image", "data:image/png;base64," + Base64.encodeToString(body.bytes(), Base64.NO_WRAP));
                    call.resolve(output);
                    return;
                }
            }
        } catch (IOException | RuntimeException ignored) {
            // Never log request URLs or response bodies.
        }
        call.reject("MAP_UNAVAILABLE");
    }

    @Override
    protected void handleOnDestroy() {
        client.dispatcher().cancelAll();
        super.handleOnDestroy();
    }
}
