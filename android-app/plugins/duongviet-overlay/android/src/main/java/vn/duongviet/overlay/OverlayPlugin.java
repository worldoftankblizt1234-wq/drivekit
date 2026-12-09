package vn.duongviet.overlay;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Plugin bong bong noi Duong Viet.
 * Web goi qua Capacitor.Plugins.Overlay:
 *   checkPermission / requestPermission: quyen hien thi tren ung dung khac
 *   checkMicPermission / requestMicPermission: quyen micro
 *   start: khoi dong dich vu nen (goi khi app con tien canh)
 *   show / hide: bat tat bong bong; stop: dung dich vu
 *   update({...}): toc do, re, canh bao, bien bao, thoi tiet, AI
 *   setMicMode({mode: tap|wake|off}); speak({text}); vibrate({ms})
 * Su kien gui ve web: voiceResult {text}, micState {state, message}
 */
@CapacitorPlugin(name = "Overlay", permissions = {
    @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO })
})
public class OverlayPlugin extends Plugin {

    private static OverlayPlugin instance;

    @Override
    public void load() {
        instance = this;
    }

    public static void emitVoiceResult(String text) {
        if (instance == null) return;
        JSObject data = new JSObject();
        data.put("text", text);
        instance.notifyListeners("voiceResult", data);
    }

    public static void emitMicState(String state, String message) {
        if (instance == null) return;
        JSObject data = new JSObject();
        data.put("state", state);
        data.put("message", message);
        instance.notifyListeners("micState", data);
    }

    @PluginMethod
    public void checkPermission(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", Settings.canDrawOverlays(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        Context ctx = getContext();
        if (!Settings.canDrawOverlays(ctx)) {
            Intent intent = new Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:" + ctx.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
        }
        JSObject ret = new JSObject();
        ret.put("granted", Settings.canDrawOverlays(ctx));
        call.resolve(ret);
    }

    @PluginMethod
    public void checkMicPermission(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", getPermissionState("microphone") == PermissionState.GRANTED);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestMicPermission(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("microphone", call, "micPermissionCallback");
    }

    @PermissionCallback
    private void micPermissionCallback(PluginCall call) {
        boolean granted = getPermissionState("microphone") == PermissionState.GRANTED;
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
        if (granted) {
            // Nang loai dich vu len location|microphone neu dich vu dang chay
            try {
                ContextCompat.startForegroundService(getContext(), new Intent(getContext(), OverlayService.class));
            } catch (Exception ignored) {}
        }
    }

    @PluginMethod
    public void start(PluginCall call) {
        Context ctx = getContext();
        if (!Settings.canDrawOverlays(ctx)) {
            call.reject("Chua co quyen hien thi tren ung dung khac");
            return;
        }
        try {
            ContextCompat.startForegroundService(ctx, new Intent(ctx, OverlayService.class));
        } catch (Exception e) {
            call.reject("Khong khoi dong duoc dich vu bong bong: " + e.getMessage());
            return;
        }
        call.resolve();
    }

    @PluginMethod
    public void show(PluginCall call) {
        OverlayService.setBubbleVisible(true);
        call.resolve();
    }

    @PluginMethod
    public void hide(PluginCall call) {
        OverlayService.setBubbleVisible(false);
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), OverlayService.class));
        call.resolve();
    }

    @PluginMethod
    public void update(PluginCall call) {
        Integer wl = call.getInt("warnLevel", 0);
        OverlayService.setData(
            call.getString("speed", ""),
            call.getString("dist", ""),
            call.getString("instr", ""),
            call.getString("warn", ""),
            wl == null ? 0 : wl,
            call.getString("signImg", ""),
            call.getString("signText", ""),
            call.getString("wxTemp", ""),
            call.getString("wxText", ""),
            call.getString("aiText", ""));
        call.resolve();
    }

    @PluginMethod
    public void setMicMode(PluginCall call) {
        OverlayService.setMicMode(call.getString("mode", "tap"));
        call.resolve();
    }

    @PluginMethod
    public void speak(PluginCall call) {
        OverlayService.speak(call.getString("text", ""));
        call.resolve();
    }

    @PluginMethod
    public void vibrate(PluginCall call) {
        Integer ms = call.getInt("ms", 200);
        OverlayService.vibrateMs(ms == null ? 200 : ms.longValue());
        call.resolve();
    }
}
