package com.sevenpetal.midnight;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

public final class PartyActivity extends Activity {
    private static final String HOST="appassets.androidplatform.net";
    private static final String PAGE="https://"+HOST+"/index.html";
    private static final String HANDS="com.picovr.permission.HAND_TRACKING";
    private static final String MIC=Manifest.permission.RECORD_AUDIO;
    private static final int AUDIO_REQUEST=1, HAND_REQUEST=2;
    private WebView web;
    private PermissionRequest pending;

    private boolean local(Uri uri){
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority());
    }

    @Override protected void onCreate(Bundle state){
        super.onCreate(state);
        web=new WebView(this);
        web.setBackgroundColor(0xff21142b);
        web.setKeepScreenOn(true);
        setContentView(web);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                if(PAGE.equals(req.getUrl().toString()) && req.isForMainFrame()){
                    try{
                        return new WebResourceResponse("text/html","UTF-8",200,"OK",
                            Collections.singletonMap("Cache-Control","no-store"),getAssets().open("index.html"));
                    }catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",
                    Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
                Uri uri=req.getUrl();
                if(local(uri) && req.isForMainFrame() && "/hands".equals(uri.getPath())){
                    if(allowed(HANDS))handResult(true);
                    else requestPermissions(new String[]{HANDS},HAND_REQUEST);
                }
                return true;
            }
            @Override public void onReceivedError(WebView view,WebResourceRequest req,WebResourceError error){
                if(req.isForMainFrame())Toast.makeText(PartyActivity.this,
                    "无法打开邀请函，请使用随包的浏览器入口",Toast.LENGTH_LONG).show();
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onPermissionRequest(PermissionRequest req){
                String[] resources=req.getResources();
                if(!local(req.getOrigin()) || resources.length!=1 ||
                   !PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resources[0]) || pending!=null){
                    req.deny();return;
                }
                if(allowed(MIC)){req.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});return;}
                pending=req;
                requestPermissions(new String[]{MIC},AUDIO_REQUEST);
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest req){
                if(pending==req)pending=null;
            }
        });
        web.loadUrl(PAGE);
    }
    private boolean allowed(String name){return checkSelfPermission(name)==PackageManager.PERMISSION_GRANTED;}
    private void handResult(boolean ok){
        web.evaluateJavascript("window.dispatchEvent(new CustomEvent('gardenhands',{detail:"+ok+"}))",null);
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] results){
        super.onRequestPermissionsResult(code,names,results);
        if(code==HAND_REQUEST)handResult(allowed(HANDS));
        if(code==AUDIO_REQUEST && pending!=null){
            if(allowed(MIC))pending.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else pending.deny();
            pending=null;
        }
    }
    @Override protected void onPause(){web.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();web.onResume();}
    @Override protected void onDestroy(){
        if(pending!=null)pending.deny();
        pending=null;
        web.destroy();
        super.onDestroy();
    }
}
