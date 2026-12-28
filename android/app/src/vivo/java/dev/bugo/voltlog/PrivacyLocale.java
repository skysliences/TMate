package dev.bugo.voltlog;

import android.content.Context;
import android.content.res.Configuration;
import android.os.LocaleList;
import java.util.Locale;

final class PrivacyLocale {
    final Context context;
    final String asset;
    final String filename;

    private PrivacyLocale(Context base, String code) {
        Configuration config = new Configuration(base.getResources().getConfiguration());
        config.setLocale(Locale.forLanguageTag(code));
        context = base.createConfigurationContext(config);
        filename = code.equals("zh-CN") ? "privacy.html" : "privacy-" + code + ".html";
        asset = code.equals("zh-CN") ? "privacy.txt" : "privacy/" + code + ".txt";
    }

    static PrivacyLocale resolve(Context base, String requested) {
        LocaleList locales = requested == null
                ? base.getResources().getConfiguration().getLocales()
                : LocaleList.forLanguageTags(requested);
        for (int i = 0; i < locales.size(); i++) {
            Locale locale = locales.get(i);
            String code = locale.getLanguage();
            if (BuildConfig.AMAP_TEST) {
                return new PrivacyLocale(base, code.equals("zh") ? "zh-CN" : "en");
            }
            switch (code) {
                case "zh":
                    boolean traditional = "Hant".equals(locale.getScript())
                            || "TW".equals(locale.getCountry()) || "HK".equals(locale.getCountry())
                            || "MO".equals(locale.getCountry());
                    return new PrivacyLocale(base, traditional ? "zh-TW" : "zh-CN");
                case "in": return new PrivacyLocale(base, "id");
                case "en": case "es": case "pt": case "fr": case "de": case "it":
                case "ja": case "ko": case "id": case "vi": case "th": case "tr":
                case "pl": case "nl": return new PrivacyLocale(base, code);
                default: break;
            }
        }
        return new PrivacyLocale(base, "en");
    }

    String text(int id) {
        return context.getString(id);
    }
}
