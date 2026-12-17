package dev.bugo.voltlog;

import org.junit.Test;
import static org.junit.Assert.*;
import java.io.IOException;
import okhttp3.MediaType;
import okhttp3.Protocol;
import okhttp3.Response;
import okhttp3.ResponseBody;

public class PolicyPageTest {
    private static final String CONTENT = "<main><h1>隐私政策</h1><p>同意 1.2.6</p></main>";
    private static final String LOCAL = "<html>" + CONTENT + "</html>";

    private String load(int status, String type, String body) throws IOException {
        try (Response response = new Response.Builder()
                .request(PolicyPage.request("privacy.html").request())
                .protocol(Protocol.HTTP_1_1).code(status).message("test")
                .body(ResponseBody.create(body, MediaType.get(type))).build()) {
            return PolicyPage.read(response, LOCAL);
        }
    }

    @Test public void displaysOnlineArticleWithoutRemoteScripts() throws IOException {
        String formatted = CONTENT.replace("<p>", "\n  <p>");
        assertEquals("<html>" + formatted + "</html>",
                load(200, "text/html; charset=utf-8", "<script>test()</script>" + formatted));
    }

    @Test public void rejectsObsoleteWrongLanguageAndInvalidPages() throws IOException {
        for (String invalid : new String[] {"", "<html>404</html>", CONTENT.replace("1.2.6","1.2.5"),
                CONTENT.replace("隐私政策","Privacy"), CONTENT.replace("<p>", "<p onclick='x()'>"),
                CONTENT.replace("</main>", ""), new String(new char[66000]) + CONTENT}) {
            assertSame(LOCAL, load(200, "text/html", invalid));
        }
        assertSame(LOCAL, load(200, "text/plain", CONTENT));
        for (int status : new int[] {301, 404, 500}) {
            assertSame(LOCAL, load(status, "text/html", CONTENT));
        }
    }

    @Test public void fixedOriginAndNoCredentials() {
        okhttp3.Request request = PolicyPage.request("privacy-ja.html").request();
        assertEquals("https://tmatedrive.com/privacy-ja.html", request.url().toString());
        assertNull(request.header("Authorization"));
        assertNull(request.header("Cookie"));
    }
}
