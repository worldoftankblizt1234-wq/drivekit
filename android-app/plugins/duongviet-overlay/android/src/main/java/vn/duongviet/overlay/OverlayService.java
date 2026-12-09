package vn.duongviet.overlay;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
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

import java.util.ArrayList;
import java.util.Locale;

/**
 * Dich vu nen + bong bong noi Duong Viet.
 * - Trang thai thu nho: bong bong tron hien toc do, doi mau theo canh bao.
 * - Cham de mo panel 3 khung: dan duong (kem anh bien bao), thoi tiet, AI (mic + tra loi).
 * - Mic: cham de noi (mac dinh) hoac luon nghe cau goi "Duong Viet oi" (cai dat tu web).
 * - AI tra loi bang loa (TTS tieng Viet) qua speak().
 */
public class OverlayService extends Service {

    private static final String CHANNEL_ID = "dk_nav_overlay";
    private static final int NOTIF_ID = 1001;

    // Du lieu tu web gui xuong
    private static volatile String sSpeed = "";
    private static volatile String sDist = "";
    private static volatile String sInstr = "";
    private static volatile String sWarn = "";
    private static volatile int sWarnLevel = 0; // 0 khong, 1 vang, 2 do
    private static volatile String sSignImg = "";
    private static volatile String sSignText = "";
    private static volatile String sWxTemp = "";
    private static volatile String sWxText = "";
    private static volatile String sAiText = "";
    private static volatile boolean sBubbleVisible = false;
    private static volatile String sMicMode = "tap"; // tap | wake | off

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
    private WindowManager.LayoutParams params;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private String lastSignImg = "";
    private boolean expanded = false;

    private SpeechRecognizer recognizer;
    private boolean listening = false;
    private boolean wakeCaptureNext = false;
    private TextToSpeech tts;
    private boolean ttsReady = false;

    public static void setData(String speed, String dist, String instr, String warn, int warnLevel,
                               String signImg, String signText, String wxTemp, String wxText, String aiText) {
        sSpeed = nz(speed); sDist = nz(dist); sInstr = nz(instr); sWarn = nz(warn);
        sWarnLevel = warnLevel;
        sSignImg = nz(signImg); sSignText = nz(signText);
        sWxTemp = nz(wxTemp); sWxText = nz(wxText); sAiText = nz(aiText);
        if (instance != null) instance.mainHandler.post(instance::refresh);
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
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        instance = null;
        stopListening();
        if (recognizer != null) { try { recognizer.destroy(); } catch (Exception ignored) {} recognizer = null; }
        if (tts != null) { try { tts.stop(); tts.shutdown(); } catch (Exception ignored) {} tts = null; }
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
            int type = ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION;
            if (micGranted()) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
            startForeground(NOTIF_ID, notif, type);
        } else {
            startForeground(NOTIF_ID, notif);
        }
    }

    /** Goi lai khi quyen mic vua duoc cap de nang loai dich vu len location|microphone. */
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

        // --- Bong bong tron thu nho ---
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
        LinearLayout.LayoutParams miniLp = new LinearLayout.LayoutParams(dp(68), dp(68));
        mini.setLayoutParams(miniLp);
        miniView = mini;

        // --- Panel 3 khung ---
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(dp(12), dp(10), dp(12), dp(10));
        panel.setBackground(roundBg(Color.argb(240, 15, 23, 42), 18, Color.argb(120, 255, 255, 255)));
        panel.setLayoutParams(new LinearLayout.LayoutParams(dp(300), LinearLayout.LayoutParams.WRAP_CONTENT));

        // Hang tren: toc do + nut mo app + nut thu gon
        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.HORIZONTAL);
        head.setGravity(Gravity.CENTER_VERTICAL);
        tvSpeed = new TextView(this);
        tvSpeed.setTextColor(Color.WHITE);
        tvSpeed.setTextSize(19);
        tvSpeed.setTypeface(Typeface.DEFAULT_BOLD);
        tvSpeed.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        head.addView(tvSpeed);
        Button btnOpen = smallBtn("Mở app");
        btnOpen.setOnClickListener(v -> openApp());
        head.addView(btnOpen);
        Button btnCollapse = smallBtn("Thu gọn");
        btnCollapse.setOnClickListener(v -> setExpanded(false));
        head.addView(btnCollapse);
        panel.addView(head);

        // Khung 1: dan duong + bien bao
        panel.addView(frameTitle("Dẫn đường"));
        LinearLayout navRow = new LinearLayout(this);
        navRow.setOrientation(LinearLayout.HORIZONTAL);
        navRow.setGravity(Gravity.CENTER_VERTICAL);
        ivSign = new ImageView(this);
        ivSign.setLayoutParams(new LinearLayout.LayoutParams(dp(52), dp(52)));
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
        panel.addView(navRow);
        tvWarn = new TextView(this);
        tvWarn.setTextSize(12.5f);
        tvWarn.setTypeface(Typeface.DEFAULT_BOLD);
        tvWarn.setMaxLines(2);
        tvWarn.setVisibility(View.GONE);
        panel.addView(tvWarn);

        // Khung 2: thoi tiet
        panel.addView(frameTitle("Thời tiết"));
        LinearLayout wxRow = new LinearLayout(this);
        wxRow.setOrientation(LinearLayout.HORIZONTAL);
        wxRow.setGravity(Gravity.CENTER_VERTICAL);
        tvWxTemp = new TextView(this);
        tvWxTemp.setTextColor(Color.WHITE);
        tvWxTemp.setTextSize(18);
        tvWxTemp.setTypeface(Typeface.DEFAULT_BOLD);
        wxRow.addView(tvWxTemp);
        tvWxText = new TextView(this);
        tvWxText.setTextColor(Color.rgb(203, 213, 225));
        tvWxText.setTextSize(12);
        tvWxText.setMaxLines(2);
        LinearLayout.LayoutParams wxLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        wxLp.leftMargin = dp(8);
        tvWxText.setLayoutParams(wxLp);
        wxRow.addView(tvWxText);
        panel.addView(wxRow);

        // Khung 3: AI
        panel.addView(frameTitle("Trợ lý AI"));
        LinearLayout aiRow = new LinearLayout(this);
        aiRow.setOrientation(LinearLayout.HORIZONTAL);
        aiRow.setGravity(Gravity.CENTER_VERTICAL);
        btnMic = new Button(this);
        btnMic.setText("Nói");
        btnMic.setTextSize(13);
        btnMic.setTextColor(Color.WHITE);
        btnMic.setBackground(roundBg(Color.rgb(15, 118, 110), 999, 0));
        btnMic.setPadding(dp(14), dp(4), dp(14), dp(4));
        btnMic.setOnClickListener(v -> onMicTap());
        aiRow.addView(btnMic);
        tvAiText = new TextView(this);
        tvAiText.setTextColor(Color.rgb(226, 232, 240));
        tvAiText.setTextSize(12);
        tvAiText.setMaxLines(3);
        LinearLayout.LayoutParams aiLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        aiLp.leftMargin = dp(8);
        tvAiText.setLayoutParams(aiLp);
        aiRow.addView(tvAiText);
        panel.addView(aiRow);

        panelView = panel;
        panelView.setVisibility(View.GONE);

        container.addView(miniView);
        container.addView(panelView);
        root = container;

        attachDrag(miniView, true);
        attachDrag(head, false);

        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            : WindowManager.LayoutParams.TYPE_PHONE;
        params = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT);
        params.gravity = Gravity.TOP | Gravity.START;
        params.x = dp(12);
        params.y = dp(120);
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

    private void attachDrag(View v, boolean isMini) {
        v.setOnTouchListener(new View.OnTouchListener() {
            private int startX, startY;
            private float touchX, touchY;
            private boolean moved;
            private long downAt;

            @Override
            public boolean onTouch(View view, MotionEvent e) {
                switch (e.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        startX = params.x; startY = params.y;
                        touchX = e.getRawX(); touchY = e.getRawY();
                        moved = false; downAt = System.currentTimeMillis();
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        int dx = Math.round(e.getRawX() - touchX);
                        int dy = Math.round(e.getRawY() - touchY);
                        if (Math.abs(dx) > dp(6) || Math.abs(dy) > dp(6)) moved = true;
                        params.x = startX + dx;
                        params.y = startY + dy;
                        if (wm != null) wm.updateViewLayout(root, params);
                        return true;
                    case MotionEvent.ACTION_UP:
                        if (!moved) {
                            if (isMini) {
                                if (System.currentTimeMillis() - downAt > 450) openApp();
                                else setExpanded(true);
                            }
                        }
                        return true;
                    default:
                        return false;
                }
            }
        });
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

    private void refresh() {
        if (tvSpeed == null) return;
        String spd = sSpeed.isEmpty() ? "— km/h" : sSpeed;
        tvSpeed.setText(spd);
        if (tvMiniSpeed != null) tvMiniSpeed.setText(spd.replace(" km/h", "") + "\nkm/h");
        String turn = (sDist.isEmpty() ? "" : sDist + "  ") + sInstr;
        tvTurn.setText(turn.trim().isEmpty() ? "Đang dẫn đường" : turn.trim());
        // Canh bao
        if (sWarn.isEmpty() || sWarnLevel == 0) {
            tvWarn.setVisibility(View.GONE);
        } else {
            tvWarn.setText(sWarn);
            tvWarn.setTextColor(sWarnLevel >= 2 ? Color.rgb(248, 113, 113) : Color.rgb(251, 191, 36));
            tvWarn.setVisibility(View.VISIBLE);
        }
        // Mau bong bong tron theo canh bao
        if (miniView != null) {
            int bg = sWarnLevel >= 2 ? Color.argb(240, 153, 27, 27)
                : sWarnLevel == 1 ? Color.argb(240, 146, 64, 14)
                : Color.argb(235, 15, 23, 42);
            miniView.setBackground(roundBg(bg, 999, Color.argb(160, 255, 255, 255)));
        }
        // Bien bao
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
        // Thoi tiet
        tvWxTemp.setText(sWxTemp.isEmpty() ? "—" : sWxTemp);
        tvWxText.setText(sWxText);
        // AI
        if (!listening) tvAiText.setText(sAiText.isEmpty() ? "Chạm Nói để hỏi trợ lý" : sAiText);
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
