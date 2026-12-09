package vn.duongviet.overlay;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.core.app.NotificationCompat;

/**
 * Dich vu nen + bong bong noi: hien toc do, khoang cach toi diem re va chi dan re
 * tren cac app khac trong luc dan duong. Keo de di chuyen, cham de mo lai app.
 */
public class OverlayService extends Service {

    private static final String CHANNEL_ID = "dk_nav_overlay";
    private static final int NOTIF_ID = 1001;

    private static volatile String sSpeed = "";
    private static volatile String sDist = "";
    private static volatile String sInstr = "";
    private static volatile String sWarn = "";
    private static volatile boolean sBubbleVisible = false;
    private static OverlayService instance;

    public static void setBubbleVisible(boolean visible) {
        sBubbleVisible = visible;
        if (instance != null) {
            instance.mainHandler.post(instance::applyVisibility);
        }
    }

    private void applyVisibility() {
        if (bubble != null) {
            bubble.setVisibility(sBubbleVisible ? View.VISIBLE : View.GONE);
        }
        refresh();
    }

    private WindowManager wm;
    private View bubble;
    private TextView tvSpeed;
    private TextView tvTurn;
    private TextView tvWarn;
    private WindowManager.LayoutParams params;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    public static void setData(String speed, String dist, String instr, String warn) {
        sSpeed = speed == null ? "" : speed;
        sDist = dist == null ? "" : dist;
        sInstr = instr == null ? "" : instr;
        sWarn = warn == null ? "" : warn;
        if (instance != null) {
            instance.mainHandler.post(instance::refresh);
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        instance = this;
        try {
            startForegroundWithNotification();
        } catch (Exception e) {
            // Thieu quyen vi tri hoac he thong tu choi: dung dich vu thay vi sap app.
            stopSelf();
            return START_NOT_STICKY;
        }
        if (bubble == null) {
            try {
                createBubble();
            } catch (Exception e) {
                stopSelf();
                return START_NOT_STICKY;
            }
        }
        applyVisibility();
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        instance = null;
        if (bubble != null && wm != null) {
            try { wm.removeView(bubble); } catch (Exception ignored) {}
            bubble = null;
        }
        super.onDestroy();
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
            .setContentTitle("Đường Việt đang dẫn đường")
            .setContentText("Bong bóng dẫn đường đang hiển thị")
            .setSmallIcon(android.R.drawable.ic_dialog_map)
            .setContentIntent(pi)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
        } else {
            startForeground(NOTIF_ID, notif);
        }
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private void createBubble() {
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(14), dp(10), dp(14), dp(10));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.argb(235, 15, 23, 42));
        bg.setCornerRadius(dp(18));
        bg.setStroke(dp(1), Color.argb(120, 255, 255, 255));
        root.setBackground(bg);

        tvSpeed = new TextView(this);
        tvSpeed.setTextColor(Color.WHITE);
        tvSpeed.setTextSize(20);
        tvSpeed.setTypeface(tvSpeed.getTypeface(), android.graphics.Typeface.BOLD);
        root.addView(tvSpeed);

        tvTurn = new TextView(this);
        tvTurn.setTextColor(Color.rgb(125, 211, 252));
        tvTurn.setTextSize(13);
        tvTurn.setMaxLines(2);
        root.addView(tvTurn);

        tvWarn = new TextView(this);
        tvWarn.setTextColor(Color.rgb(251, 191, 36));
        tvWarn.setTextSize(12);
        tvWarn.setMaxLines(2);
        tvWarn.setVisibility(View.GONE);
        root.addView(tvWarn);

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

        root.setOnTouchListener(new View.OnTouchListener() {
            private int startX, startY;
            private float touchX, touchY;
            private boolean moved;

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        startX = params.x;
                        startY = params.y;
                        touchX = e.getRawX();
                        touchY = e.getRawY();
                        moved = false;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        int dx = Math.round(e.getRawX() - touchX);
                        int dy = Math.round(e.getRawY() - touchY);
                        if (Math.abs(dx) > dp(6) || Math.abs(dy) > dp(6)) moved = true;
                        params.x = startX + dx;
                        params.y = startY + dy;
                        if (wm != null) wm.updateViewLayout(bubble, params);
                        return true;
                    case MotionEvent.ACTION_UP:
                        if (!moved) {
                            Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
                            if (open != null) {
                                open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                                startActivity(open);
                            }
                        }
                        return true;
                    default:
                        return false;
                }
            }
        });

        bubble = root;
        wm.addView(bubble, params);
    }

    private void refresh() {
        if (tvSpeed == null) return;
        tvSpeed.setText(sSpeed.isEmpty() ? "— km/h" : sSpeed);
        String turn = (sDist.isEmpty() ? "" : sDist + "  ") + sInstr;
        tvTurn.setText(turn.trim().isEmpty() ? "Đang dẫn đường" : turn.trim());
        if (sWarn.isEmpty()) {
            tvWarn.setVisibility(View.GONE);
        } else {
            tvWarn.setText(sWarn);
            tvWarn.setVisibility(View.VISIBLE);
        }
    }
}
