package com.xiaolong9781.ledgerly;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * 应用内更新：问局域网里的开发服务器有没有新版本，有就下载并拉起系统安装器。
 *
 * 为什么必须写在原生这边：
 *   WebView 里的网页没有权限装别的 App，只有壳（这个 Android 工程）才能拉起安装器。
 *
 * 两个方法：
 *   check({urls: [...]})  依次问这几个地址的 /api/latest，第一个通的就返回版本信息
 *   install({url})        下载 APK 到缓存目录，再用 FileProvider + Intent 交给系统安装器
 */
@CapacitorPlugin(name = "ApkUpdater")
public class ApkUpdaterPlugin extends Plugin {

    /** 问服务器：有没有新版本 */
    @PluginMethod
    public void check(PluginCall call) {
        JSArray urlsArray = call.getArray("urls");
        final String[] bases;
        try {
            bases = urlsArray != null ? urlsArray.toList().toArray(new String[0]) : new String[0];
        } catch (Exception e) {
            call.reject("地址列表看不懂");
            return;
        }

        new Thread(() -> {
            for (String base : bases) {
                if (base == null || base.isEmpty()) continue;
                try {
                    String json = httpGet(trimSlash(base) + "/api/latest", 4000);
                    if (json == null) continue;

                    JSONObject o = new JSONObject(json);
                    String version = o.optString("version", "");
                    if (version.isEmpty()) continue;

                    JSObject ret = new JSObject();
                    ret.put("version", version);
                    ret.put("url", trimSlash(base) + o.optString("apk", ""));
                    call.resolve(ret);
                    return;
                } catch (Exception ignored) {
                    // 这个地址不通，试下一个
                }
            }
            call.reject("连不上更新服务器（手机和电脑要在同一个 Wi-Fi）");
        }).start();
    }

    /** 下载并安装 */
    @PluginMethod
    public void install(PluginCall call) {
        String url = call.getString("url");
        if (url == null || url.isEmpty()) { call.reject("缺少下载地址"); return; }

        new Thread(() -> {
            try {
                File apk = new File(getContext().getCacheDir(), "ledgerly-update.apk");
                download(url, apk);
                getActivity().runOnUiThread(() -> {
                    openInstaller(apk);
                    call.resolve();
                });
            } catch (Exception e) {
                call.reject("下载失败：" + e.getMessage());
            }
        }).start();
    }

    /** 交给系统安装器。安卓 8 起要先给「安装未知应用」权限，没有就把用户送到那个开关页 */
    private void openInstaller(File apk) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent setting = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName()));
            getActivity().startActivity(setting);
            return;
        }

        Uri uri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                apk);

        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        getActivity().startActivity(intent);
    }

    // ---------- 小工具 ----------

    private static String trimSlash(String s) {
        return s.endsWith("/") ? s.substring(0, s.length() - 1) : s;
    }

    private static String httpGet(String urlText, int timeoutMs) {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(urlText);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(timeoutMs);
            conn.setReadTimeout(timeoutMs);
            conn.setRequestMethod("GET");

            if (conn.getResponseCode() != 200) return null;

            try (InputStream in = conn.getInputStream()) {
                byte[] buf = new byte[8192];
                StringBuilder sb = new StringBuilder();
                int n;
                while ((n = in.read(buf)) > 0) sb.append(new String(buf, 0, n, "UTF-8"));
                return sb.toString();
            }
        } catch (Exception e) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private static void download(String urlText, File out) throws Exception {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(urlText);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(20000);
            conn.setRequestMethod("GET");

            if (conn.getResponseCode() != 200) throw new Exception("HTTP " + conn.getResponseCode());

            try (InputStream in = conn.getInputStream();
                 FileOutputStream fos = new FileOutputStream(out)) {
                byte[] buf = new byte[16384];
                int n;
                while ((n = in.read(buf)) > 0) fos.write(buf, 0, n);
            }
        } finally {
            if (conn != null) conn.disconnect();
        }
    }
}
