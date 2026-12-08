package com.xiaolong9781.ledgerly;

import android.content.Intent;
import android.net.Uri;
import android.util.Base64;

import androidx.core.content.FileProvider;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;

/**
 * 导出文件用：把内容写进缓存目录，然后拉起系统分享面板。
 *
 * 为什么要它：WebView 里 <a download> 那种下载在安卓上是不工作的（没有 DownloadListener，
 * blob 地址系统也接不住），点了没任何反应。走系统分享面板最稳，还能直接发微信/保存到文件。
 */
@CapacitorPlugin(name = "FileShare")
public class SharePlugin extends Plugin {

    @PluginMethod
    public void share(PluginCall call) {
        String filename = call.getString("filename", "share.bin");
        String data = call.getString("data", "");
        String mime = call.getString("mime", "application/octet-stream");

        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);

            File dir = new File(getContext().getCacheDir(), "share");
            if (!dir.exists() && !dir.mkdirs()) throw new Exception("建不了缓存目录");
            File f = new File(dir, filename);

            try (FileOutputStream fos = new FileOutputStream(f)) {
                fos.write(bytes);
            }

            Uri uri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                f
            );

            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType(mime);
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.putExtra(Intent.EXTRA_SUBJECT, filename);
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(send, "导出");
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(chooser);

            call.resolve();
        } catch (Exception e) {
            call.reject("导出失败：" + e.getMessage());
        }
    }
}
