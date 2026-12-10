package vn.duongviet.overlay;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import androidx.media3.common.MediaItem;
import androidx.media3.common.Player;
import androidx.media3.exoplayer.ExoPlayer;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Dich vu nen + bong bong noi Duong Viet.
 * - Bong bong tron: toc do + chu "cham mo", doi mau theo canh bao, keo duoc, giu lau mo app.
 * - Panel 4 khung keo duoc tu moi cho trong, cham ra ngoai tu thu gon, nho vi tri.
 *   1 Dan duong (+ anh bien bao), 2 Thoi tiet, 3 AI (mic noi + loa tra loi),
 *   4 Nhac: file trong may / radio online / dieu khien app nhac khac.
 */
public class OverlayService extends Service {

    private static final String CHANNEL_ID = "dk_nav_overlay";
    private static final int NOTIF_ID = 1001;
    private static final String PREFS = "dk_overlay";

    private static volatile String sSpeed = "";
    private static volatile String sDist = "";
    private static volatile String sInstr = "";
    private static volatile String sWarn = "";
    private static volatile int sWarnLevel = 0;
    private static volatile String sSignImg = "";
    private static volatile String sSignText = "";
    private static volatile String sWxTemp = "";
    private static volatile String sWxText = "";
    private static volatile String sAiText = "";
    private static volatile boolean sBubbleVisible = false;
    private static volatile String sMicMode = "tap";
    private static volatile double sLat = 0, sLng = 0, sBearing = 0;
    private static volatile String sRemain = "";
    private static volatile boolean sNavigating = false;
    private static volatile double[][] sRoute = null; // [lng, lat]
    private static volatile double sDestLat = 0, sDestLng = 0;
    private static volatile String sMusicFx = "beat"; // off | soft | beat

    private static OverlayService instance;

    private WindowManager wm;
    private View root;
    private View miniView;
    private View panelView;
    private TextView tvMiniSpeed;
    private TextView tvSpeed;
    private TextView tvTurn;
    private TextView tvWarn;
    private ImageView ivSign;
    private TextView tvSign;
    private TextView tvWxTemp;
    private TextView tvWxText;
    private TextView tvAiText;
    private Button btnMic;
    private TextView tvMusicTitle;
    private TextView tvMusicSource;
    private Button btnPlayPause;
    private TextView tvRemain;
    private MiniMapView miniMap;
    private GlowView glowView;
    private View miniInner;
    private View[] frames;
    private Button[] tabBtns;
    private int currentFrame = 0;
    private android.media.audiofx.Visualizer visualizer;
    private volatile float vizLevel = -1f;
    private boolean glowRunning = false;
    private String externalAppName = "";
    private boolean externalPlaying = false;
    private WindowManager.LayoutParams params;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private String lastSignImg = "";
    private boolean expanded = false;

    private SpeechRecognizer recognizer;
    private boolean listening = false;
    private boolean wakeCaptureNext = false;
    private TextToSpeech tts;
    private boolean ttsReady = false;

    // Nhac
    private ExoPlayer player;
    private String musicSource = "local"; // local | radio | external
    private String musicTitle = "";
    private boolean musicPlaying = false;
    private List<String[]> localQueue = new ArrayList<>(); // {uri, title}
    private int localIndex = -1;
    private MediaController externalController;
    private final Runnable extPoll = new Runnable() {
        @Override public void run() {
            pollExternal();
            mainHandler.postDelayed(this, 1500);
        }
    };

    public static void setData(String speed, String dist, String instr, String warn, int warnLevel,
                               String signImg, String signText, String wxTemp, String wxText, String aiText,
                               double lat, double lng, double bearing, String remain, boolean navigating) {
        sSpeed = nz(speed); sDist = nz(dist); sInstr = nz(instr); sWarn = nz(warn);
        sWarnLevel = warnLevel;
        sSignImg = nz(signImg); sSignText = nz(signText);
        sWxTemp = nz(wxTemp); sWxText = nz(wxText); sAiText = nz(aiText);
        sLat = lat; sLng = lng; sBearing = bearing; sRemain = nz(remain); sNavigating = navigating;
        if (instance != null) instance.mainHandler.post(instance::refresh);
    }

    /** Tuyến đường cho minimap: "lng,lat;lng,lat;..." (đã giảm điểm ở web). */
    public static void setRouteData(String csv, double destLat, double destLng) {
        try {
            if (csv == null || csv.isEmpty()) {
                sRoute = null;
            } else {
                String[] parts = csv.split(";");
                double[][] pts = new double[parts.length][2];
                int n = 0;
                for (String p : parts) {
                    String[] xy = p.split(",");
                    if (xy.length != 2) continue;
                    pts[n][0] = Double.parseDouble(xy[0]);
                    pts[n][1] = Double.parseDouble(xy[1]);
                    n++;
                }
                sRoute = n >= 2 ? java.util.Arrays.copyOf(pts, n) : null;
            }
            sDestLat = destLat; sDestLng = destLng;
        } catch (Exception ignored) { sRoute = null; }
        if (instance != null) instance.mainHandler.post(instance::refresh);
    }

    public static void setMusicFx(String mode) {
        sMusicFx = nz(mode).isEmpty() ? "beat" : mode;
        if (instance != null) instance.mainHandler.post(instance::applyMusicFx);
    }

    private static String nz(String s) { return s == null ? "" : s; }

    public static void setBubbleVisible(boolean visible) {
        sBubbleVisible = visible;
        if (instance != null) instance.mainHandler.post(instance::applyVisibility);
    }

    public static void setMicMode(String mode) {
        sMicMode = nz(mode).isEmpty() ? "tap" : mode;
        if (instance != null) instance.mainHandler.post(instance::applyMicMode);
    }

    public static void speak(String text) {
        if (instance != null) instance.mainHandler.post(() -> instance.speakInternal(text));
    }

    public static void vibrateMs(long ms) {
        if (instance != null) instance.mainHandler.post(() -> instance.vibrateInternal(ms));
    }

    public static void playLocal(List<String[]> queue, int index) {
        if (instance != null) instance.mainHandler.post(() -> instance.playLocalInternal(queue, index));
    }

    public static void playRadio(String url, String name) {
        if (instance != null) instance.mainHandler.post(() -> instance.playRadioInternal(url, name));
    }

    public static void musicControl(String action) {
        if (instance != null) instance.mainHandler.post(() -> instance.musicControlInternal(action));
    }

    public static void setMusicSource(String source) {
        if (instance != null) instance.mainHandler.post(() -> instance.setMusicSourceInternal(source));
    }

    public static String musicStateJson() {
        if (instance == null) return "{\"source\":\"local\",\"title\":\"\",\"playing\":false}";
        return instance.musicStateJsonInternal();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        instance = this;
        try {
            startForegroundWithNotification();
        } catch (Exception e) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (root == null) {
            try { createBubble(); } catch (Exception e) { stopSelf(); return START_NOT_STICKY; }
        }
        initTts();
        applyVisibility();
        applyMicMode();
        startNativeGps();
        mainHandler.removeCallbacks(extPoll);
        mainHandler.post(extPoll);
        // Khong tu khoi dong lai sau khi bi dong: dong app la bong bong mat.
        return START_NOT_STICKY;
    }

    /** Nguoi dung vuot dong app khoi danh sach gan day: tat han dich vu + bong bong. */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    // GPS goc tu dich vu nen: chay deu ca khi app o nen (GPS cua trang web bi
    // Android giam khi app o nen, gay bao mat GPS oan). Cap ve web qua su kien gpsFix.
    private android.location.LocationListener gpsListener;
    // Toc do tinh thang tu GPS goc cua dich vu nen: bong bong hien dung ke ca
    // khi trang web trong app bi Android tam dung o nen.
    private volatile float nativeSpeedKmh = -1f;
    private volatile long nativeSpeedAt = 0;
    private android.location.Location lastNativeLoc;

    private void startNativeGps() {
        if (gpsListener != null) return;
        if (ContextCompat.checkSelfPermission(this, android.Manifest.permission.ACCESS_FINE_LOCATION)
                != PackageManager.PERMISSION_GRANTED) return;
        try {
            android.location.LocationManager lm =
                (android.location.LocationManager) getSystemService(LOCATION_SERVICE);
            if (lm == null) return;
            gpsListener = new android.location.LocationListener() {
                @Override public void onLocationChanged(android.location.Location loc) {
                    try {
                        float sp = -1f;
                        if (loc.hasSpeed()) sp = loc.getSpeed();
                        else if (lastNativeLoc != null && loc.getProvider() != null
                                && loc.getProvider().equals(lastNativeLoc.getProvider())) {
                            // Chi tinh toc do tu khoang cach khi cung nguon dinh vi:
                            // tron GPS/NETWORK/FUSED lam khoang cach nhay ao khi dung yen.
                            float dt = (loc.getTime() - lastNativeLoc.getTime()) / 1000f;
                            float dist = loc.distanceTo(lastNativeLoc);
                            float acc = loc.hasAccuracy() ? loc.getAccuracy() : 999f;
                            if (dt >= 0.5f) sp = dist < Math.max(8f, acc) ? 0f : dist / dt;
                        }
                        if (sp >= 0f && sp <= 70f) {
                            if (sp < 0.8f) sp = 0f;
                            float kmh = sp * 3.6f;
                            nativeSpeedKmh = nativeSpeedKmh < 0f ? kmh : (0.2f * kmh + 0.8f * nativeSpeedKmh);
                            nativeSpeedAt = System.currentTimeMillis();
                        }
                        lastNativeLoc = loc;
                        mainHandler.post(() -> refresh());
                    } catch (Exception ignored) {}
                    OverlayPlugin.emitGpsFix(loc.getLatitude(), loc.getLongitude(),
                        loc.hasAccuracy() ? loc.getAccuracy() : 999f,
                        loc.hasSpeed() ? loc.getSpeed() : -1f,
                        loc.hasBearing() ? loc.getBearing() : -1f,
                        loc.getTime());
                }
                @Override public void onStatusChanged(String p, int s, Bundle b) {}
                @Override public void onProviderEnabled(String p) {}
                @Override public void onProviderDisabled(String p) {}
            };
            if (lm.isProviderEnabled(android.location.LocationManager.GPS_PROVIDER)) {
                lm.requestLocationUpdates(android.location.LocationManager.GPS_PROVIDER, 1000, 1f, gpsListener, Looper.getMainLooper());
            }
            if (android.os.Build.VERSION.SDK_INT >= 31) {
                try { lm.requestLocationUpdates(android.location.LocationManager.FUSED_PROVIDER, 1000, 0f, gpsListener, Looper.getMainLooper()); } catch (Exception ignored) {}
            }
            if (lm.isProviderEnabled(android.location.LocationManager.NETWORK_PROVIDER)) {
                lm.requestLocationUpdates(android.location.LocationManager.NETWORK_PROVIDER, 2000, 0f, gpsListener, Looper.getMainLooper());
            }
        } catch (Exception ignored) {}
        mainHandler.removeCallbacks(gpsKeepAlive);
        mainHandler.postDelayed(gpsKeepAlive, 5000);
    }

    private final Runnable gpsKeepAlive = new Runnable() {
        @Override public void run() {
            try {
                long age = lastNativeLoc == null ? Long.MAX_VALUE : System.currentTimeMillis() - lastNativeLoc.getTime();
                if (age > 8000) {
                    android.location.LocationManager lm =
                        (android.location.LocationManager) getSystemService(LOCATION_SERVICE);
                    if (lm != null && ContextCompat.checkSelfPermission(OverlayService.this, android.Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                        android.location.Location best = null;
                        String[] provs = { android.location.LocationManager.GPS_PROVIDER, android.location.LocationManager.NETWORK_PROVIDER, android.location.LocationManager.PASSIVE_PROVIDER };
                        for (String pv : provs) {
                            try { android.location.Location l = lm.getLastKnownLocation(pv); if (l != null && (best == null || l.getTime() > best.getTime())) best = l; } catch (Exception ignored) {}
                        }
                        if (android.os.Build.VERSION.SDK_INT >= 31) {
                            try { android.location.Location l = lm.getLastKnownLocation(android.location.LocationManager.FUSED_PROVIDER); if (l != null && (best == null || l.getTime() > best.getTime())) best = l; } catch (Exception ignored) {}
                        }
                        if (best != null && (lastNativeLoc == null || best.getTime() > lastNativeLoc.getTime())) {
                            lastNativeLoc = best;
                            OverlayPlugin.emitGpsFix(best.getLatitude(), best.getLongitude(),
                                best.hasAccuracy() ? best.getAccuracy() : 999f,
                                best.hasSpeed() ? best.getSpeed() : -1f,
                                best.hasBearing() ? best.getBearing() : -1f,
                                best.getTime());
                        }
                    }
                }
            } catch (Exception ignored) {}
            mainHandler.postDelayed(this, 5000);
        }
    };

    private void stopNativeGps() {
        mainHandler.removeCallbacks(gpsKeepAlive);
        if (gpsListener == null) return;
        try {
            android.location.LocationManager lm =
                (android.location.LocationManager) getSystemService(LOCATION_SERVICE);
            if (lm != null) lm.removeUpdates(gpsListener);
        } catch (Exception ignored) {}
        gpsListener = null;
    }

    @Override
    public void onDestroy() {
        glowRunning = false;
        mainHandler.removeCallbacks(glowTick);
        try { if (visualizer != null) { visualizer.setEnabled(false); visualizer.release(); } } catch (Exception ignored) {}
        visualizer = null;
        instance = null;
        stopNativeGps();
        mainHandler.removeCallbacks(extPoll);
        stopListening();
        if (recognizer != null) { try { recognizer.destroy(); } catch (Exception ignored) {} recognizer = null; }
        if (tts != null) { try { tts.stop(); tts.shutdown(); } catch (Exception ignored) {} tts = null; }
        if (player != null) { try { player.release(); } catch (Exception ignored) {} player = null; }
        if (root != null && wm != null) {
            try { wm.removeView(root); } catch (Exception ignored) {}
            root = null;
        }
        super.onDestroy();
    }

    private boolean micGranted() {
        return ContextCompat.checkSelfPermission(this, android.Manifest.permission.RECORD_AUDIO)
            == PackageManager.PERMISSION_GRANTED;
    }

    private void startForegroundWithNotification() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm != null) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID, "Dẫn đường Đường Việt", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Giữ bong bóng dẫn đường khi ứng dụng ở nền");
            nm.createNotificationChannel(ch);
        }
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent pi = null;
        if (open != null) {
            open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            pi = PendingIntent.getActivity(this, 0, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        }
        Notification notif = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Đường Việt đang chạy")
            .setContentText("Bong bóng dẫn đường sẵn sàng")
            .setSmallIcon(android.R.drawable.ic_dialog_map)
            .setContentIntent(pi)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            int type = ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION | ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK;
            if (micGranted()) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
            startForeground(NOTIF_ID, notif, type);
        } else {
            startForeground(NOTIF_ID, notif);
        }
    }

    public void refreshForegroundType() {
        try { startForegroundWithNotification(); } catch (Exception ignored) {}
        applyMicMode();
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private GradientDrawable roundBg(int color, int radiusDp, int strokeColor) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(radiusDp));
        if (strokeColor != 0) g.setStroke(dp(2), strokeColor);
        return g;
    }

    private void createBubble() {
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);

        LinearLayout container = new LinearLayout(this);
        container.setOrientation(LinearLayout.VERTICAL);

        // --- Bong bong tron thu nho (co vong sang theo nhac o ngoai) ---
        android.widget.FrameLayout miniWrap = new android.widget.FrameLayout(this);
        miniWrap.setLayoutParams(new LinearLayout.LayoutParams(dp(104), dp(104)));
        glowView = new GlowView(this);
        miniWrap.addView(glowView, new android.widget.FrameLayout.LayoutParams(dp(104), dp(104)));
        LinearLayout mini = new LinearLayout(this);
        mini.setOrientation(LinearLayout.VERTICAL);
        mini.setGravity(Gravity.CENTER);
        mini.setBackground(roundBg(Color.argb(235, 15, 23, 42), 999, Color.argb(160, 255, 255, 255)));
        tvMiniSpeed = new TextView(this);
        tvMiniSpeed.setTextColor(Color.WHITE);
        tvMiniSpeed.setTextSize(15);
        tvMiniSpeed.setTypeface(Typeface.DEFAULT_BOLD);
        tvMiniSpeed.setGravity(Gravity.CENTER);
        mini.addView(tvMiniSpeed);
        TextView tvHint = new TextView(this);
        tvHint.setText("chạm mở");
        tvHint.setTextColor(Color.rgb(148, 163, 184));
        tvHint.setTextSize(8);
        tvHint.setGravity(Gravity.CENTER);
        mini.addView(tvHint);
        android.widget.FrameLayout.LayoutParams miniLp = new android.widget.FrameLayout.LayoutParams(dp(70), dp(70));
        miniLp.gravity = Gravity.CENTER;
        miniWrap.addView(mini, miniLp);
        miniInner = mini;
        miniView = miniWrap;

        // --- Panel gon: dau trang + minimap + 4 nut muc, hien 1 khung mot luc ---
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(dp(10), dp(8), dp(10), dp(8));
        panel.setBackground(roundBg(Color.argb(242, 15, 23, 42), 18, Color.argb(120, 255, 255, 255)));
        panel.setLayoutParams(new LinearLayout.LayoutParams(dp(264), LinearLayout.LayoutParams.WRAP_CONTENT));

        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.HORIZONTAL);
        head.setGravity(Gravity.CENTER_VERTICAL);
        tvSpeed = new TextView(this);
        tvSpeed.setTextColor(Color.WHITE);
        tvSpeed.setTextSize(17);
        tvSpeed.setTypeface(Typeface.DEFAULT_BOLD);
        head.addView(tvSpeed);
        tvRemain = new TextView(this);
        tvRemain.setTextColor(Color.rgb(148, 163, 184));
        tvRemain.setTextSize(11.5f);
        tvRemain.setGravity(Gravity.END);
        tvRemain.setMaxLines(1);
        tvRemain.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        head.addView(tvRemain);
        Button btnOpen = smallBtn("Mở");
        btnOpen.setOnClickListener(v -> openApp());
        head.addView(btnOpen);
        Button btnCollapse = smallBtn("–");
        btnCollapse.setOnClickListener(v -> setExpanded(false));
        head.addView(btnCollapse);
        panel.addView(head);

        miniMap = new MiniMapView(this);
        LinearLayout.LayoutParams mmLp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(104));
        mmLp.topMargin = dp(6);
        miniMap.setLayoutParams(mmLp);
        miniMap.setVisibility(View.GONE);
        panel.addView(miniMap);

        tvWarn = new TextView(this);
        tvWarn.setTextSize(12.5f);
        tvWarn.setTypeface(Typeface.DEFAULT_BOLD);
        tvWarn.setMaxLines(2);
        tvWarn.setVisibility(View.GONE);
        panel.addView(tvWarn);

        // Hang 4 nut muc
        LinearLayout tabRow = new LinearLayout(this);
        tabRow.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams tabRowLp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        tabRowLp.topMargin = dp(6);
        tabRow.setLayoutParams(tabRowLp);
        String[] tabNames = {"Đường", "Trời", "AI", "Nhạc"};
        tabBtns = new Button[4];
        for (int i = 0; i < 4; i++) {
            final int idx = i;
            Button b = new Button(this);
            b.setText(tabNames[i]);
            b.setTextSize(12);
            b.setPadding(dp(2), dp(3), dp(2), dp(3));
            LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
            if (i > 0) blp.leftMargin = dp(4);
            b.setLayoutParams(blp);
            b.setOnClickListener(v -> showFrame(idx));
            tabBtns[i] = b;
            tabRow.addView(b);
        }
        panel.addView(tabRow);

        frames = new View[4];

        // Khung Duong: re tiep theo + bien bao
        LinearLayout frameNav = new LinearLayout(this);
        frameNav.setOrientation(LinearLayout.VERTICAL);
        LinearLayout navRow = new LinearLayout(this);
        navRow.setOrientation(LinearLayout.HORIZONTAL);
        navRow.setGravity(Gravity.CENTER_VERTICAL);
        ivSign = new ImageView(this);
        ivSign.setLayoutParams(new LinearLayout.LayoutParams(dp(44), dp(44)));
        ivSign.setVisibility(View.GONE);
        navRow.addView(ivSign);
        LinearLayout navTexts = new LinearLayout(this);
        navTexts.setOrientation(LinearLayout.VERTICAL);
        navTexts.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        tvTurn = new TextView(this);
        tvTurn.setTextColor(Color.rgb(125, 211, 252));
        tvTurn.setTextSize(13);
        tvTurn.setMaxLines(2);
        navTexts.addView(tvTurn);
        tvSign = new TextView(this);
        tvSign.setTextColor(Color.WHITE);
        tvSign.setTextSize(12);
        tvSign.setMaxLines(2);
        tvSign.setVisibility(View.GONE);
        navTexts.addView(tvSign);
        navRow.addView(navTexts);
        frameNav.addView(navRow);
        frames[0] = frameNav;
        panel.addView(frameNav);

        // Khung Troi: thoi tiet 1 dong gon
        LinearLayout frameWx = new LinearLayout(this);
        frameWx.setOrientation(LinearLayout.HORIZONTAL);
        frameWx.setGravity(Gravity.CENTER_VERTICAL);
        tvWxTemp = new TextView(this);
        tvWxTemp.setTextColor(Color.WHITE);
        tvWxTemp.setTextSize(18);
        tvWxTemp.setTypeface(Typeface.DEFAULT_BOLD);
        frameWx.addView(tvWxTemp);
        tvWxText = new TextView(this);
        tvWxText.setTextColor(Color.rgb(203, 213, 225));
        tvWxText.setTextSize(12);
        tvWxText.setMaxLines(2);
        LinearLayout.LayoutParams wxLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        wxLp.leftMargin = dp(8);
        tvWxText.setLayoutParams(wxLp);
        frameWx.addView(tvWxText);
        frames[1] = frameWx;
        panel.addView(frameWx);

        // Khung AI: nut noi + cau tra loi gan nhat
        LinearLayout frameAi = new LinearLayout(this);
        frameAi.setOrientation(LinearLayout.HORIZONTAL);
        frameAi.setGravity(Gravity.CENTER_VERTICAL);
        btnMic = new Button(this);
        btnMic.setText("Nói");
        btnMic.setTextSize(13);
        btnMic.setTextColor(Color.WHITE);
        btnMic.setBackground(roundBg(Color.rgb(15, 118, 110), 999, 0));
        btnMic.setPadding(dp(14), dp(4), dp(14), dp(4));
        btnMic.setOnClickListener(v -> onMicTap());
        frameAi.addView(btnMic);
        tvAiText = new TextView(this);
        tvAiText.setTextColor(Color.rgb(226, 232, 240));
        tvAiText.setTextSize(12);
        tvAiText.setMaxLines(3);
        LinearLayout.LayoutParams aiLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        aiLp.leftMargin = dp(8);
        tvAiText.setLayoutParams(aiLp);
        frameAi.addView(tvAiText);
        frames[2] = frameAi;
        panel.addView(frameAi);

        // Khung Nhac: ten bai/app + dieu khien
        LinearLayout frameMusic = new LinearLayout(this);
        frameMusic.setOrientation(LinearLayout.VERTICAL);
        tvMusicTitle = new TextView(this);
        tvMusicTitle.setTextColor(Color.WHITE);
        tvMusicTitle.setTextSize(12.5f);
        tvMusicTitle.setMaxLines(2);
        tvMusicTitle.setText("Chưa phát nhạc");
        frameMusic.addView(tvMusicTitle);
        tvMusicSource = new TextView(this);
        tvMusicSource.setTextColor(Color.rgb(148, 163, 184));
        tvMusicSource.setTextSize(10.5f);
        tvMusicSource.setText("Nguồn: nhạc trong máy");
        frameMusic.addView(tvMusicSource);
        LinearLayout musicRow = new LinearLayout(this);
        musicRow.setOrientation(LinearLayout.HORIZONTAL);
        musicRow.setGravity(Gravity.CENTER_VERTICAL);
        Button btnPrev = smallBtn("⏮");
        btnPrev.setOnClickListener(v -> musicControlInternal("prev"));
        musicRow.addView(btnPrev);
        btnPlayPause = smallBtn("▶");
        btnPlayPause.setOnClickListener(v -> musicControlInternal("toggle"));
        musicRow.addView(btnPlayPause);
        Button btnNext = smallBtn("⏭");
        btnNext.setOnClickListener(v -> musicControlInternal("next"));
        musicRow.addView(btnNext);
        Button btnList = smallBtn("Danh sách");
        btnList.setOnClickListener(v -> { openApp(); OverlayPlugin.emitMusicListRequest(); });
        musicRow.addView(btnList);
        frameMusic.addView(musicRow);
        frames[3] = frameMusic;
        panel.addView(frameMusic);

        panelView = panel;
        panelView.setVisibility(View.GONE);
        showFrame(0);

        container.addView(miniView);
        container.addView(panelView);
        root = container;

        attachDrag(miniView, true);
        attachDrag(panel, false);
        // Cham ra ngoai cua so noi: su kien ACTION_OUTSIDE ve root cua cua so,
        // dat listener o container de thu gon panel.
        container.setOnTouchListener((view, e) -> {
            if (e.getAction() == MotionEvent.ACTION_OUTSIDE) {
                if (expanded) setExpanded(false);
                return true;
            }
            return false;
        });

        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            : WindowManager.LayoutParams.TYPE_PHONE;
        params = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
                | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH,
            PixelFormat.TRANSLUCENT);
        params.gravity = Gravity.TOP | Gravity.START;
        SharedPreferences prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        params.x = prefs.getInt("posX", dp(12));
        params.y = prefs.getInt("posY", dp(120));
        wm.addView(root, params);
    }

    private TextView frameTitle(String text) {
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextColor(Color.rgb(148, 163, 184));
        t.setTextSize(10.5f);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(8);
        lp.bottomMargin = dp(2);
        t.setLayoutParams(lp);
        return t;
    }

    private Button smallBtn(String text) {
        Button b = new Button(this);
        b.setText(text);
        b.setTextSize(11);
        b.setTextColor(Color.WHITE);
        b.setBackground(roundBg(Color.argb(60, 255, 255, 255), 999, 0));
        b.setPadding(dp(10), dp(2), dp(10), dp(2));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.leftMargin = dp(6);
        b.setLayoutParams(lp);
        return b;
    }

    /**
     * Keo duoc tu moi cho trong tren khung: listener dat o root cua khung,
     * nut bam van nhan cham binh thuong (nut xu ly cham rieng), keo khi ngon tay
     * di chuyen qua nguong. Cham ra ngoai khung (ACTION_OUTSIDE) thi thu gon.
     */
    private void attachDrag(View v, boolean isMini) {
        v.setOnTouchListener(new View.OnTouchListener() {
            private int startX, startY;
            private float touchX, touchY;
            private boolean moved;
            private long downAt;

            @Override
            public boolean onTouch(View view, MotionEvent e) {
                switch (e.getAction()) {
                    case MotionEvent.ACTION_OUTSIDE:
                        if (expanded) setExpanded(false);
                        return true;
                    case MotionEvent.ACTION_DOWN:
                        startX = params.x; startY = params.y;
                        touchX = e.getRawX(); touchY = e.getRawY();
                        moved = false; downAt = System.currentTimeMillis();
                        // PHAI tra true: tra false o ACTION_DOWN thi Android khong gui
                        // tiep MOVE/UP nua -> cham khong mo, keo khong duoc. Nut bam
                        // van nhan cham binh thuong vi nut xu ly su kien truoc khung cha.
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        int dx = Math.round(e.getRawX() - touchX);
                        int dy = Math.round(e.getRawY() - touchY);
                        if (Math.abs(dx) > dp(8) || Math.abs(dy) > dp(8)) moved = true;
                        if (moved) {
                            params.x = startX + dx;
                            params.y = startY + dy;
                            if (wm != null) wm.updateViewLayout(root, params);
                            return true;
                        }
                        return false;
                    case MotionEvent.ACTION_UP:
                        if (moved) savePosition();
                        else if (isMini) {
                            if (System.currentTimeMillis() - downAt > 450) openApp();
                            else setExpanded(true);
                        }
                        return moved;
                    default:
                        return false;
                }
            }
        });
    }

    private void savePosition() {
        try {
            getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putInt("posX", params.x).putInt("posY", params.y).apply();
        } catch (Exception ignored) {}
    }

    private void setExpanded(boolean exp) {
        expanded = exp;
        if (miniView != null) miniView.setVisibility(exp ? View.GONE : View.VISIBLE);
        if (panelView != null) panelView.setVisibility(exp ? View.VISIBLE : View.GONE);
        refresh();
    }

    private void openApp() {
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (open != null) {
            open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            startActivity(open);
        }
    }

    private void applyVisibility() {
        if (root != null) root.setVisibility(sBubbleVisible ? View.VISIBLE : View.GONE);
        refresh();
    }

    private void showFrame(int idx) {
        currentFrame = idx;
        if (frames != null) {
            for (int i = 0; i < frames.length; i++) {
                if (frames[i] != null) frames[i].setVisibility(i == idx ? View.VISIBLE : View.GONE);
            }
        }
        if (tabBtns != null) {
            for (int i = 0; i < tabBtns.length; i++) {
                if (tabBtns[i] == null) continue;
                boolean sel = i == idx;
                tabBtns[i].setTextColor(sel ? Color.WHITE : Color.rgb(148, 163, 184));
                tabBtns[i].setBackground(roundBg(sel ? Color.rgb(15, 118, 110) : Color.rgb(30, 41, 59), 999, 0));
            }
        }
    }

    private void refresh() {
        if (tvSpeed == null) return;
        String spd;
        if (nativeSpeedKmh >= 0f && System.currentTimeMillis() - nativeSpeedAt < 5000) {
            spd = Math.round(nativeSpeedKmh) + " km/h";
        } else {
            spd = sSpeed.isEmpty() ? "— km/h" : sSpeed;
        }
        tvSpeed.setText(spd);
        if (tvMiniSpeed != null) tvMiniSpeed.setText(spd.replace(" km/h", "") + "\nkm/h");
        if (tvRemain != null) tvRemain.setText(sNavigating ? sRemain : "");
        if (miniMap != null) {
            boolean showMap = sNavigating && sRoute != null && sRoute.length > 1 && (sLat != 0 || sLng != 0);
            miniMap.setVisibility(showMap ? View.VISIBLE : View.GONE);
            if (showMap) { miniMap.setPos(sLat, sLng, sBearing); miniMap.invalidate(); }
        }
        applyMusicFx();
        String turn = (sDist.isEmpty() ? "" : sDist + "  ") + sInstr;
        tvTurn.setText(turn.trim().isEmpty() ? "Đang dẫn đường" : turn.trim());
        if (sWarn.isEmpty() || sWarnLevel == 0) {
            tvWarn.setVisibility(View.GONE);
        } else {
            tvWarn.setText(sWarn);
            tvWarn.setTextColor(sWarnLevel >= 2 ? Color.rgb(248, 113, 113) : Color.rgb(251, 191, 36));
            tvWarn.setVisibility(View.VISIBLE);
        }
        if (miniInner != null) {
            int bg = sWarnLevel >= 2 ? Color.argb(240, 153, 27, 27)
                : sWarnLevel == 1 ? Color.argb(240, 146, 64, 14)
                : Color.argb(235, 15, 23, 42);
            miniInner.setBackground(roundBg(bg, 999, Color.argb(160, 255, 255, 255)));
        }
        if (!sSignImg.isEmpty() && !sSignImg.equals(lastSignImg)) {
            lastSignImg = sSignImg;
            try {
                byte[] bytes = Base64.decode(sSignImg, Base64.DEFAULT);
                Bitmap bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                if (bmp != null) ivSign.setImageBitmap(bmp);
            } catch (Exception ignored) {}
        }
        boolean hasSign = !sSignText.isEmpty();
        ivSign.setVisibility(hasSign ? View.VISIBLE : View.GONE);
        tvSign.setVisibility(hasSign ? View.VISIBLE : View.GONE);
        if (hasSign) tvSign.setText(sSignText);
        tvWxTemp.setText(sWxTemp.isEmpty() ? "—" : sWxTemp);
        tvWxText.setText(sWxText);
        if (!listening) tvAiText.setText(sAiText.isEmpty() ? "Chạm Nói để hỏi trợ lý" : sAiText);
        refreshMusicUi();
    }

    // ---------- Nhac ----------

    private ExoPlayer ensurePlayer() {
        if (player == null) {
            player = new ExoPlayer.Builder(this).build();
            player.addListener(new Player.Listener() {
                @Override public void onIsPlayingChanged(boolean isPlaying) {
                    musicPlaying = isPlaying;
                    refreshMusicUi();
                    OverlayPlugin.emitMusicState(musicStateJsonInternal());
                }
                @Override public void onPlaybackStateChanged(int state) {
                    if (state == Player.STATE_ENDED && "local".equals(musicSource)) {
                        musicControlInternal("next");
                    }
                }
            });
        }
        return player;
    }

    private void playLocalInternal(List<String[]> queue, int index) {
        if (queue == null || queue.isEmpty()) return;
        localQueue = queue;
        localIndex = Math.max(0, Math.min(index, queue.size() - 1));
        musicSource = "local";
        playLocalAt(localIndex);
    }

    private void playLocalAt(int index) {
        if (localQueue.isEmpty()) return;
        localIndex = (index + localQueue.size()) % localQueue.size();
        String[] item = localQueue.get(localIndex);
        musicTitle = item[1];
        ExoPlayer p = ensurePlayer();
        p.setMediaItem(MediaItem.fromUri(Uri.parse(item[0])));
        p.prepare();
        p.play();
        refreshMusicUi();
        OverlayPlugin.emitMusicState(musicStateJsonInternal());
    }

    private void playRadioInternal(String url, String name) {
        musicSource = "radio";
        musicTitle = name == null ? "Radio" : name;
        ExoPlayer p = ensurePlayer();
        p.setMediaItem(MediaItem.fromUri(Uri.parse(url)));
        p.prepare();
        p.play();
        refreshMusicUi();
        OverlayPlugin.emitMusicState(musicStateJsonInternal());
    }

    private void setMusicSourceInternal(String source) {
        if (source == null) return;
        musicSource = source;
        if ("external".equals(source)) {
            if (player != null) player.pause();
            pollExternal();
        }
        refreshMusicUi();
        OverlayPlugin.emitMusicState(musicStateJsonInternal());
    }

    private void musicControlInternal(String action) {
        // Tu nhan dien nguon: app khac dang phat nhac ma trinh phat cua minh
        // khong phat thi cac nut dieu khien app khac, ke ca khi nguoi dung
        // chua vao app chon tab "App nhac khac" (truoc day nut bam vao
        // trinh phat trong rong nen khong co tac dung).
        boolean ownPlaying = player != null && player.isPlaying();
        boolean extPlaying = false;
        try {
            android.media.AudioManager am0 = (android.media.AudioManager) getSystemService(Context.AUDIO_SERVICE);
            extPlaying = am0 != null && am0.isMusicActive() && !ownPlaying;
        } catch (Exception ignored) {}
        boolean useExternal = !ownPlaying && (extPlaying || "external".equals(musicSource));
        if (useExternal) {
            if (!"external".equals(musicSource)) musicSource = "external";
            // Dieu khien app nhac khac bang phim media he thong: khong can quyen
            // doc thong bao (quyen do lam Play Protect chan cung cai dat moi).
            // Doi lai: khong doc duoc ten bai cua app khac, chi dieu khien phat/dung/chuyen.
            try {
                android.media.AudioManager am = (android.media.AudioManager) getSystemService(Context.AUDIO_SERVICE);
                int key;
                switch (action) {
                    case "next": key = android.view.KeyEvent.KEYCODE_MEDIA_NEXT; break;
                    case "prev": key = android.view.KeyEvent.KEYCODE_MEDIA_PREVIOUS; break;
                    case "play": key = android.view.KeyEvent.KEYCODE_MEDIA_PLAY; break;
                    case "pause": key = android.view.KeyEvent.KEYCODE_MEDIA_PAUSE; break;
                    default: key = android.view.KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE; break;
                }
                if (am != null) {
                    am.dispatchMediaKeyEvent(new android.view.KeyEvent(android.view.KeyEvent.ACTION_DOWN, key));
                    am.dispatchMediaKeyEvent(new android.view.KeyEvent(android.view.KeyEvent.ACTION_UP, key));
                }
                if ("toggle".equals(action)) musicPlaying = !musicPlaying;
                else if ("play".equals(action)) musicPlaying = true;
                else if ("pause".equals(action)) musicPlaying = false;
                musicTitle = "App nhạc khác";
                refreshMusicUi();
                OverlayPlugin.emitMusicState(musicStateJsonInternal());
            } catch (Exception ignored) {}
            return;
        }
        ExoPlayer p = ensurePlayer();
        switch (action) {
            case "toggle": if (p.isPlaying()) p.pause(); else p.play(); break;
            case "play": p.play(); break;
            case "pause": p.pause(); break;
            case "next": if ("local".equals(musicSource)) playLocalAt(localIndex + 1); break;
            case "prev": if ("local".equals(musicSource)) playLocalAt(localIndex - 1); break;
        }
    }

    private void pollExternal() {
        // Nhan biet app khac dang phat nhac bang isMusicActive (API cong khai):
        // API an doc uid/trang thai bi mot so may chan (REDMI) nen khong dua vao do.
        try {
            android.media.AudioManager am = (android.media.AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            boolean ownPlaying = player != null && player.isPlaying();
            boolean playing = am.isMusicActive() && !ownPlaying;
            boolean changed = playing != externalPlaying;
            externalPlaying = playing;
            // App khac bat dau phat nhac: tu chuyen nguon sang app khac de
            // nut tren bong bong va vong sang theo dung nguon dang phat.
            if (playing && !"external".equals(musicSource)) {
                musicSource = "external";
                changed = true;
            }
            if ("external".equals(musicSource)) {
                musicTitle = "App nhạc khác";
                musicPlaying = playing;
                if (changed) {
                    refreshMusicUi();
                    OverlayPlugin.emitMusicState(musicStateJsonInternal());
                }
            }
            if (changed) applyMusicFx();
        } catch (Exception ignored) {}
    }

    // ---------- Vong sang theo nhac quanh vong tron nho ----------
    // Chi mau lanh (ngoc/xanh duong/tim/mint), tranh do/vang/cam cua canh bao.

    private boolean anyMusicPlaying() {
        return musicPlaying || externalPlaying;
    }

    private void applyMusicFx() {
        boolean want = !"off".equals(sMusicFx) && anyMusicPlaying() && sWarnLevel == 0
            && !expanded && sBubbleVisible;
        if (want && !glowRunning) {
            glowRunning = true;
            mainHandler.post(glowTick);
        } else if (!want && glowRunning) {
            glowRunning = false;
            mainHandler.removeCallbacks(glowTick);
            if (glowView != null) { glowView.level = 0f; glowView.invalidate(); }
        }
        updateVisualizer();
    }

    private final Runnable glowTick = new Runnable() {
        @Override public void run() {
            if (!glowRunning) return;
            long t = System.currentTimeMillis();
            float level;
            if ("beat".equals(sMusicFx) && vizLevel >= 0f) {
                level = vizLevel;
            } else {
                level = 0.38f + 0.28f * (float) Math.sin(t / 300.0);
            }
            if (glowView != null) {
                glowView.level = Math.max(0f, Math.min(1f, level));
                glowView.hue = 210f + 50f * (float) Math.sin(t / 1900.0); // 160..260 mau lanh
                // Vet sang quet quanh mep: quay nhanh hon khi nhac manh (120..230 do/giay)
                glowView.sweepAngle = (glowView.sweepAngle + 6f + 5.5f * glowView.level) % 360f;
                glowView.invalidate();
            }
            mainHandler.postDelayed(this, 50);
        }
    };

    private void updateVisualizer() {
        try {
            boolean want = "beat".equals(sMusicFx) && anyMusicPlaying() && sWarnLevel == 0;
            if (want && visualizer == null) {
                int session = player != null ? player.getAudioSessionId() : 0;
                try {
                    visualizer = new android.media.audiofx.Visualizer(session);
                    visualizer.setCaptureSize(android.media.audiofx.Visualizer.getCaptureSizeRange()[0]);
                    visualizer.setDataCaptureListener(new android.media.audiofx.Visualizer.OnDataCaptureListener() {
                        @Override public void onWaveFormDataCapture(android.media.audiofx.Visualizer v, byte[] wave, int rate) {
                            double sum = 0;
                            for (byte b : wave) { int d = (b & 0xFF) - 128; sum += d * d; }
                            double rms = Math.sqrt(sum / Math.max(1, wave.length)) / 128.0;
                            vizLevel = (float) Math.min(1.0, rms * 3.2);
                        }
                        @Override public void onFftDataCapture(android.media.audiofx.Visualizer v, byte[] fft, int rate) {}
                    }, android.media.audiofx.Visualizer.getMaxCaptureRate() / 2, true, false);
                } catch (Exception e) {
                    visualizer = null;
                    vizLevel = -1f;
                }
            }
            if (visualizer != null) visualizer.setEnabled(want);
            if (!want) vizLevel = -1f;
        } catch (Exception ignored) {}
    }

    private class GlowView extends View {
        float level = 0f;
        float hue = 200f;
        float sweepAngle = 0f;
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final android.graphics.RectF arcRect = new android.graphics.RectF();
        GlowView(Context c) { super(c); }
        @Override protected void onDraw(Canvas canvas) {
            super.onDraw(canvas);
            if (level <= 0.01f) return;
            float cx = getWidth() / 2f, cy = getHeight() / 2f;
            float base = dp(35);
            int color = Color.HSVToColor(new float[]{hue, 0.72f, 1f});
            // Quang ngoai mem
            paint.setShader(null);
            paint.setStyle(Paint.Style.FILL);
            paint.setColor(color);
            paint.setAlpha((int) (18 + 46 * level));
            canvas.drawCircle(cx, cy, base + dp(8) + dp(14) * level, paint);
            // Vong nen mo
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeCap(Paint.Cap.ROUND);
            paint.setStrokeWidth(dp(2));
            paint.setAlpha((int) (34 + 40 * level));
            canvas.drawCircle(cx, cy, base + dp(3), paint);
            // Vet sang quet quanh mep (kieu vong sang chay quanh hinh tron):
            // dai sang cong ~140 do, dau sang nhat roi mo dan ve duoi, mau lanh
            // mint -> ngoc -> xanh duong -> tim. Do sang va do day nhap theo nhac.
            float r = base + dp(3) + dp(3) * level;
            arcRect.set(cx - r, cy - r, cx + r, cy + r);
            int mint = Color.HSVToColor(new float[]{160f, 0.65f, 1f});
            int cyan = Color.HSVToColor(new float[]{190f, 0.72f, 1f});
            int blue = Color.HSVToColor(new float[]{220f, 0.72f, 1f});
            int purple = Color.HSVToColor(new float[]{265f, 0.62f, 1f});
            int clear = Color.TRANSPARENT;
            android.graphics.SweepGradient sweep = new android.graphics.SweepGradient(cx, cy,
                new int[]{clear, mint, cyan, blue, purple, clear},
                new float[]{0f, 0.10f, 0.20f, 0.30f, 0.40f, 0.52f});
            paint.setShader(sweep);
            paint.setAlpha((int) (120 + 135 * level));
            paint.setStrokeWidth(dp(3) + dp(3) * level);
            canvas.save();
            canvas.rotate(sweepAngle, cx, cy);
            canvas.drawArc(arcRect, 0, 360, false, paint);
            canvas.restore();
            paint.setShader(null);
            // Diem sang o dau vet quet
            double headRad = Math.toRadians(sweepAngle + 72); // tam dai sang ~0.20 vong
            float hx = cx + (float) (r * Math.cos(headRad));
            float hy = cy + (float) (r * Math.sin(headRad));
            paint.setStyle(Paint.Style.FILL);
            paint.setColor(cyan);
            paint.setAlpha((int) (50 + 110 * level));
            canvas.drawCircle(hx, hy, dp(5) + dp(7) * level, paint);
        }
    }

    // ---------- Minimap ve net nhe ----------
    private class MiniMapView extends View {
        private double uLat = 0, uLng = 0, bearing = 0;
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        MiniMapView(Context c) { super(c); }
        void setPos(double lat, double lng, double brg) { uLat = lat; uLng = lng; bearing = brg; }
        @Override protected void onDraw(Canvas canvas) {
            super.onDraw(canvas);
            float w = getWidth(), h = getHeight();
            // Nen
            paint.setStyle(Paint.Style.FILL);
            paint.setColor(Color.rgb(11, 18, 32));
            canvas.drawRoundRect(0, 0, w, h, dp(10), dp(10), paint);
            double[][] route = sRoute;
            if (route == null || route.length < 2 || (uLat == 0 && uLng == 0)) return;
            double mPerDegLat = 111320.0;
            double mPerDegLng = 111320.0 * Math.cos(Math.toRadians(uLat));
            float scale = w / 650f; // khung nhin ngang 650m
            float ux = w / 2f, uy = h * 0.62f;
            // Diem gan nhat tren tuyen
            int nearest = 0; double bestD = Double.MAX_VALUE;
            for (int i = 0; i < route.length; i++) {
                double dx = (route[i][0] - uLng) * mPerDegLng;
                double dy = (route[i][1] - uLat) * mPerDegLat;
                double d = dx * dx + dy * dy;
                if (d < bestD) { bestD = d; nearest = i; }
            }
            canvas.save();
            canvas.translate(ux, uy);
            canvas.rotate((float) -bearing);
            // Luoi mo moi 150m
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(1f);
            paint.setColor(Color.argb(28, 148, 163, 184));
            float step = 150f * scale;
            for (float gx = -w; gx <= w; gx += step) canvas.drawLine(gx, -h, gx, h, paint);
            for (float gy = -h; gy <= h; gy += step) canvas.drawLine(-w, gy, w, gy, paint);
            // Tuyen: phan da qua xam, phan con lai xanh
            paint.setStrokeCap(Paint.Cap.ROUND);
            paint.setStrokeJoin(Paint.Join.ROUND);
            Path passed = new Path(), ahead = new Path();
            for (int i = 0; i < route.length; i++) {
                float x = (float) ((route[i][0] - uLng) * mPerDegLng) * scale;
                float y = -(float) ((route[i][1] - uLat) * mPerDegLat) * scale;
                if (i == 0) { passed.moveTo(x, y); }
                else if (i <= nearest) passed.lineTo(x, y);
                if (i == nearest) ahead.moveTo(x, y);
                else if (i > nearest) ahead.lineTo(x, y);
            }
            paint.setColor(Color.rgb(71, 85, 105));
            paint.setStrokeWidth(dp(3));
            canvas.drawPath(passed, paint);
            paint.setColor(Color.rgb(34, 197, 94));
            paint.setStrokeWidth(dp(4));
            canvas.drawPath(ahead, paint);
            // Diem den
            if (sDestLat != 0 || sDestLng != 0) {
                float dx = (float) ((sDestLng - uLng) * mPerDegLng) * scale;
                float dy = -(float) ((sDestLat - uLat) * mPerDegLat) * scale;
                paint.setStyle(Paint.Style.FILL);
                paint.setColor(Color.rgb(239, 68, 68));
                canvas.drawCircle(dx, dy, dp(5), paint);
                paint.setColor(Color.WHITE);
                canvas.drawCircle(dx, dy, dp(2), paint);
            }
            canvas.restore();
            // Mui ten vi tri (huong len tren sau khi xoay)
            Path arrow = new Path();
            arrow.moveTo(ux, uy - dp(9));
            arrow.lineTo(ux - dp(6), uy + dp(7));
            arrow.lineTo(ux, uy + dp(3));
            arrow.lineTo(ux + dp(6), uy + dp(7));
            arrow.close();
            paint.setStyle(Paint.Style.FILL);
            paint.setColor(Color.rgb(56, 189, 248));
            canvas.drawPath(arrow, paint);
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(Math.max(1f, dp(1) * 1.5f));
            paint.setColor(Color.WHITE);
            canvas.drawPath(arrow, paint);
        }
    }

    private void refreshMusicUi() {
        if (tvMusicTitle == null) return;
        tvMusicTitle.setText(musicTitle == null || musicTitle.isEmpty() ? "Chưa phát nhạc" : musicTitle);
        String src = "local".equals(musicSource) ? "Nguồn: nhạc trong máy"
            : "radio".equals(musicSource) ? "Nguồn: radio online"
            : "Nguồn: app nhạc khác";
        tvMusicSource.setText(src);
        btnPlayPause.setText(musicPlaying ? "⏸" : "▶");
        applyMusicFx();
    }

    private String musicStateJsonInternal() {
        String t = (musicTitle == null ? "" : musicTitle).replace("\\", "\\\\").replace("\"", "\\\"");
        return "{\"source\":\"" + musicSource + "\",\"title\":\"" + t + "\",\"playing\":" + musicPlaying + "}";
    }

    // ---------- Mic / nhan dang giong noi ----------

    private void applyMicMode() {
        if (btnMic != null) btnMic.setVisibility("off".equals(sMicMode) ? View.GONE : View.VISIBLE);
        if ("wake".equals(sMicMode)) {
            if (micGranted()) startListening(true);
        } else {
            if (!wakeCaptureNext) stopListening();
        }
    }

    private void onMicTap() {
        if ("off".equals(sMicMode)) return;
        if (!micGranted()) {
            OverlayPlugin.emitMicState("need_permission", "Chưa cấp quyền micro");
            tvAiText.setText("Chưa cấp quyền micro. Mở app để cấp quyền nhé.");
            return;
        }
        if (listening && !"wake".equals(sMicMode)) {
            stopListening();
            return;
        }
        wakeCaptureNext = false;
        startListening(false);
    }

    private SpeechRecognizer ensureRecognizer() {
        if (recognizer == null) {
            recognizer = SpeechRecognizer.createSpeechRecognizer(this);
            recognizer.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle p) { listening = true; setAiStatus("Đang nghe..."); }
                @Override public void onBeginningOfSpeech() {}
                @Override public void onRmsChanged(float rms) {}
                @Override public void onBufferReceived(byte[] b) {}
                @Override public void onEndOfSpeech() {}
                @Override public void onError(int error) {
                    listening = false;
                    if ("wake".equals(sMicMode)) {
                        mainHandler.postDelayed(() -> { if ("wake".equals(sMicMode)) startListening(true); }, 900);
                    } else {
                        setAiStatus("Chưa nghe rõ, chạm Nói để thử lại");
                        OverlayPlugin.emitMicState("idle", "");
                    }
                }
                @Override public void onResults(Bundle results) {
                    listening = false;
                    ArrayList<String> texts = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    String text = (texts != null && !texts.isEmpty()) ? texts.get(0) : "";
                    handleHeard(text);
                }
                @Override public void onPartialResults(Bundle partial) {
                    ArrayList<String> texts = partial.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (texts != null && !texts.isEmpty()) setAiStatus("“" + texts.get(0) + "”");
                }
                @Override public void onEvent(int type, Bundle p) {}
            });
        }
        return recognizer;
    }

    private void startListening(boolean wakeLoop) {
        if (!micGranted()) return;
        try {
            SpeechRecognizer sr = ensureRecognizer();
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "vi-VN");
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            sr.startListening(intent);
            listening = true;
            if (!wakeLoop) setAiStatus("Đang nghe...");
        } catch (Exception e) {
            listening = false;
        }
    }

    private void stopListening() {
        listening = false;
        if (recognizer != null) {
            try { recognizer.stopListening(); } catch (Exception ignored) {}
        }
    }

    private void handleHeard(String text) {
        String t = text == null ? "" : text.trim();
        if ("wake".equals(sMicMode) && !wakeCaptureNext) {
            String low = t.toLowerCase(Locale.ROOT);
            int idx = low.indexOf("đường việt");
            if (idx < 0) idx = low.indexOf("duong viet");
            if (idx < 0) {
                mainHandler.postDelayed(() -> { if ("wake".equals(sMicMode)) startListening(true); }, 400);
                return;
            }
            String rest = t.substring(Math.min(t.length(), idx + 10)).trim();
            if (rest.length() >= 2) {
                emitCommand(rest);
            } else {
                wakeCaptureNext = true;
                setAiStatus("Đang nghe lệnh...");
                startListening(false);
            }
            return;
        }
        wakeCaptureNext = false;
        if (!t.isEmpty()) emitCommand(t);
        else setAiStatus("Chưa nghe rõ, chạm Nói để thử lại");
        if ("wake".equals(sMicMode)) {
            mainHandler.postDelayed(() -> { if ("wake".equals(sMicMode)) startListening(true); }, 600);
        }
    }

    private void emitCommand(String text) {
        setAiStatus("“" + text + "”");
        OverlayPlugin.emitVoiceResult(text);
    }

    private void setAiStatus(String s) {
        if (tvAiText != null) tvAiText.setText(s);
    }

    // ---------- Loa (TTS) + rung ----------

    private void initTts() {
        if (tts != null) return;
        try {
            tts = new TextToSpeech(this, status -> {
                if (status == TextToSpeech.SUCCESS) {
                    int r = tts.setLanguage(new Locale("vi", "VN"));
                    ttsReady = r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED;
                }
            });
        } catch (Exception ignored) {}
    }

    private void speakInternal(String text) {
        if (tts == null || !ttsReady || text == null || text.isEmpty()) return;
        try { tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "dk_ov"); } catch (Exception ignored) {}
    }

    private void vibrateInternal(long ms) {
        try {
            Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (v == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
            } else {
                v.vibrate(ms);
            }
        } catch (Exception ignored) {}
    }
}
