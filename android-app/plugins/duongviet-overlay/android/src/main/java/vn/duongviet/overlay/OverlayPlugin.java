package vn.duongviet.overlay;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Plugin bong bong dan duong noi tren app khac (Android overlay).
 * Web goi qua Capacitor.Plugins.Overlay:
 *   checkPermission() -> { granted: boolean }
 *   requestPermission() -> mo man hinh cai dat "Hien thi tren ung dung khac"
 *   show() / hide() -> bat/tat bong bong (qua OverlayService)
 *   update({ speed, dist, instr, warn }) -> cap nhat noi dung bong bong
 */
@CapacitorPlugin(name = "Overlay")
public class OverlayPlugin extends Plugin {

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
                Uri.parse("package:" + ctx.getPackageName())
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
        }
        JSObject ret = new JSObject();
        ret.put("granted", Settings.canDrawOverlays(ctx));
        call.resolve(ret);
    }

    @PluginMethod
    public void show(PluginCall call) {
        Context ctx = getContext();
        if (!Settings.canDrawOverlays(ctx)) {
            call.reject("Chua co quyen hien thi tren ung dung khac");
            return;
        }
        Intent intent = new Intent(ctx, OverlayService.class);
        ContextCompat.startForegroundService(ctx, intent);
        call.resolve();
    }

    @PluginMethod
    public void hide(PluginCall call) {
        Context ctx = getContext();
        ctx.stopService(new Intent(ctx, OverlayService.class));
        call.resolve();
    }

    @PluginMethod
    public void update(PluginCall call) {
        OverlayService.setData(
            call.getString("speed", ""),
            call.getString("dist", ""),
            call.getString("instr", ""),
            call.getString("warn", "")
        );
        call.resolve();
    }
}
