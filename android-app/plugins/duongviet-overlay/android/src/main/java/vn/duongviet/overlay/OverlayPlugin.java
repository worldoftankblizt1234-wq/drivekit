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
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;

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
    @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }),
    @Permission(alias = "mediaAudio", strings = { Manifest.permission.READ_MEDIA_AUDIO }),
    @Permission(alias = "mediaLegacy", strings = { Manifest.permission.READ_EXTERNAL_STORAGE })
})
public class OverlayPlugin extends Plugin {

    private static OverlayPlugin instance;

    @Override
    public void load() {
        instance = this;
        // Khoi tao Firebase cho FCM (workflow build khong copy google-services.json
        // vao android/app nen tu khoi tao bang thong tin project drivekit-c88ef)
        try {
            if (FirebaseApp.getApps(getContext()).isEmpty()) {
                FirebaseOptions options = new FirebaseOptions.Builder()
                    .setApiKey("AIzaSyBxXuyeizjxyhdG4Q8A4_xmG5XOE1-Ebws")
                    .setApplicationId("1:1073887619343:android:b87ec63fc75a432f71f67a")
                    .setProjectId("drivekit-c88ef")
                    .setGcmSenderId("1073887619343")
                    .setDatabaseUrl("https://drivekit-c88ef-default-rtdb.asia-southeast1.firebasedatabase.app")
                    .setStorageBucket("drivekit-c88ef.firebasestorage.app")
                    .build();
                FirebaseApp.initializeApp(getContext(), options);
            }
        } catch (Exception e) {
            android.util.Log.w("DuongViet", "Firebase init failed", e);
        }
    }

    @PluginMethod
    public void googleSignIn(PluginCall call) {
        GoogleSignInHelper.signIn(getActivity(), new GoogleSignInHelper.Callback() {
            @Override
            public void onToken(String idToken) {
                JSObject ret = new JSObject();
                ret.put("idToken", idToken);
                call.resolve(ret);
            }

            @Override
            public void onError(String code, String message) {
                call.reject(message, code);
            }
        });
    }

    @PluginMethod
    public void googleSignOut(PluginCall call) {
        GoogleSignInHelper.signOut(getActivity());
        call.resolve();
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

    public static void emitMusicState(String json) {
        if (instance == null) return;
        JSObject data = new JSObject();
        data.put("json", json);
        instance.notifyListeners("musicState", data);
    }

    public static void emitGpsFix(double lat, double lng, float acc, float speed, float bearing, long time) {
        if (instance == null) return;
        JSObject data = new JSObject();
        data.put("lat", lat);
        data.put("lng", lng);
        data.put("acc", acc);
        data.put("speed", speed);
        data.put("bearing", bearing);
        data.put("time", time);
        instance.notifyListeners("gpsFix", data);
    }

    public static void emitMusicListRequest() {
        if (instance == null) return;
        instance.notifyListeners("musicListRequest", new JSObject());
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
        // Dich vu co the da bi he thong dung: khoi dong lai truoc khi hien bong bong
        try {
            Context ctx = getContext();
            if (Settings.canDrawOverlays(ctx)) {
                ContextCompat.startForegroundService(ctx, new Intent(ctx, OverlayService.class));
            }
        } catch (Exception ignored) {}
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
        Double lat = call.getDouble("lat", 0.0);
        Double lng = call.getDouble("lng", 0.0);
        Double brg = call.getDouble("bearing", 0.0);
        Boolean nav = call.getBoolean("navigating", false);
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
            call.getString("aiText", ""),
            lat == null ? 0 : lat,
            lng == null ? 0 : lng,
            brg == null ? 0 : brg,
            call.getString("remain", ""),
            nav != null && nav);
        call.resolve();
    }

    @PluginMethod
    public void setRoute(PluginCall call) {
        Double dLat = call.getDouble("destLat", 0.0);
        Double dLng = call.getDouble("destLng", 0.0);
        OverlayService.setRouteData(call.getString("coords", ""),
            dLat == null ? 0 : dLat, dLng == null ? 0 : dLng);
        call.resolve();
    }

    @PluginMethod
    public void setMusicFx(PluginCall call) {
        OverlayService.setMusicFx(call.getString("mode", "beat"));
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

    // ---------- Nhac ----------

    // Android 13+ dung READ_MEDIA_AUDIO; may cu dung READ_EXTERNAL_STORAGE.
    // (Gop ca hai vao mot alias thi may moi khong bao gio "da cap" vi quyen cu
    // khong cap duoc nua -> nut Cap quyen bam mai khong an.)
    private String mediaAlias() {
        return android.os.Build.VERSION.SDK_INT >= 33 ? "mediaAudio" : "mediaLegacy";
    }

    private boolean mediaGranted() {
        String perm = android.os.Build.VERSION.SDK_INT >= 33
            ? Manifest.permission.READ_MEDIA_AUDIO
            : Manifest.permission.READ_EXTERNAL_STORAGE;
        return androidx.core.content.ContextCompat.checkSelfPermission(getContext(), perm)
            == android.content.pm.PackageManager.PERMISSION_GRANTED;
    }

    @PluginMethod
    public void checkMediaPermission(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", mediaGranted());
        call.resolve(ret);
    }

    @PluginMethod
    public void requestMediaPermission(PluginCall call) {
        if (mediaGranted()) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias(mediaAlias(), call, "mediaPermissionCallback");
    }

    @PermissionCallback
    private void mediaPermissionCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", mediaGranted());
        call.resolve(ret);
    }

    /** Mo trang quyen cua app trong Cai dat (khi nguoi dung da tu choi vinh vien). */
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            android.content.Intent intent = new android.content.Intent(
                android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                android.net.Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        } catch (Exception ignored) {}
        call.resolve();
    }

    /** Danh sach bai nhac trong may (MediaStore), toi da 500 bai. */
    @PluginMethod
    public void listSongs(PluginCall call) {
        com.getcapacitor.JSArray songs = new com.getcapacitor.JSArray();
        try {
            android.net.Uri uri = android.provider.MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
            String[] proj = {
                android.provider.MediaStore.Audio.Media._ID,
                android.provider.MediaStore.Audio.Media.TITLE,
                android.provider.MediaStore.Audio.Media.ARTIST,
                android.provider.MediaStore.Audio.Media.DURATION
            };
            String sel = android.provider.MediaStore.Audio.Media.IS_MUSIC + " != 0";
            try (android.database.Cursor c = getContext().getContentResolver().query(uri, proj, sel, null,
                    android.provider.MediaStore.Audio.Media.TITLE + " ASC")) {
                if (c != null) {
                    int idCol = c.getColumnIndexOrThrow(android.provider.MediaStore.Audio.Media._ID);
                    int titleCol = c.getColumnIndexOrThrow(android.provider.MediaStore.Audio.Media.TITLE);
                    int artistCol = c.getColumnIndexOrThrow(android.provider.MediaStore.Audio.Media.ARTIST);
                    int durCol = c.getColumnIndexOrThrow(android.provider.MediaStore.Audio.Media.DURATION);
                    while (c.moveToNext() && songs.length() < 500) {
                        long id = c.getLong(idCol);
                        JSObject s = new JSObject();
                        s.put("uri", android.content.ContentUris.withAppendedId(uri, id).toString());
                        s.put("title", c.getString(titleCol));
                        s.put("artist", c.getString(artistCol));
                        s.put("durationMs", c.getLong(durCol));
                        songs.put(s);
                    }
                }
            }
        } catch (Exception e) {
            call.reject("Khong doc duoc danh sach nhac: " + e.getMessage());
            return;
        }
        JSObject ret = new JSObject();
        ret.put("songs", songs);
        call.resolve(ret);
    }

    @PluginMethod
    public void playLocal(PluginCall call) {
        try {
            com.getcapacitor.JSArray arr = call.getArray("queue");
            Integer index = call.getInt("index", 0);
            java.util.List<String[]> queue = new java.util.ArrayList<>();
            if (arr != null) {
                for (int i = 0; i < arr.length(); i++) {
                    org.json.JSONObject o = arr.getJSONObject(i);
                    queue.add(new String[]{ o.optString("uri", ""), o.optString("title", "") });
                }
            }
            OverlayService.playLocal(queue, index == null ? 0 : index);
        } catch (Exception e) {
            call.reject("Khong phat duoc nhac: " + e.getMessage());
            return;
        }
        call.resolve();
    }

    @PluginMethod
    public void playRadio(PluginCall call) {
        OverlayService.playRadio(call.getString("url", ""), call.getString("name", "Radio"));
        call.resolve();
    }

    @PluginMethod
    public void musicControl(PluginCall call) {
        OverlayService.musicControl(call.getString("action", "toggle"));
        call.resolve();
    }

    @PluginMethod
    public void setMusicSource(PluginCall call) {
        OverlayService.setMusicSource(call.getString("source", "local"));
        call.resolve();
    }

    @PluginMethod
    public void getMusicState(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("json", OverlayService.musicStateJson());
        call.resolve(ret);
    }

    // Da bo han cac ham lien quan quyen doc thong bao: Play Protect chan cung
    // cai dat moi cho app ngoai cua hang co dau hieu dung quyen nay.
}
