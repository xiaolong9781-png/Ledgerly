package com.xiaolong9781.ledgerly;

import android.graphics.Color;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // 自己写的插件要先注册，再走父类
        registerPlugin(ApkUpdaterPlugin.class);
        registerPlugin(SharePlugin.class);
        super.onCreate(savedInstanceState);

        // WebView 还没画之前先铺成页面底色，别闪白
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setBackgroundColor(Color.parseColor("#F5F5F7"));
        }
    }
}
