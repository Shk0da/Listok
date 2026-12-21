package ru.listok.daily;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import java.time.ZonedDateTime;

public final class Reminders extends BroadcastReceiver {
    static final String CHANNEL = "unfinished";
    private static final int NOTE = 13;
    private static final String ACTION = "ru.listok.daily.CHECK_TASKS";
    private static final int FLAGS = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;

    static void channel(Context c) {
        NotificationChannel channel = new NotificationChannel(CHANNEL, "Незавершённые дела", NotificationManager.IMPORTANCE_DEFAULT);
        channel.setDescription("Напоминание в выбранные дни, если в списке остались дела");
        c.getSystemService(NotificationManager.class).createNotificationChannel(channel);
    }
    static boolean allowed(Context c) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) return false;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = nm.getNotificationChannel(CHANNEL);
        return nm.areNotificationsEnabled() && (ch == null || ch.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }
    static boolean exact(Context c) {
        return Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }
    private static PendingIntent alarm(Context c, int code) {
        return PendingIntent.getBroadcast(c, code, new Intent(c, Reminders.class).setAction(ACTION), FLAGS);
    }
    private static void show(Context c, int count) {
        channel(c);
        Intent open = new Intent(c, MainActivity.class).setAction("ru.listok.daily.OPEN")
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Notification n = new Notification.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.notify).setColor(0xff466249)
                .setContentTitle(Plan.countLabel(count))
                .setContentText("Открыть список дел")
                .setContentIntent(PendingIntent.getActivity(c, 51, open, FLAGS))
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setCategory(Notification.CATEGORY_REMINDER).setAutoCancel(true).build();
        c.getSystemService(NotificationManager.class).notify(NOTE, n);
    }
    // Store and notification changes use the same lock on the WebView bridge and the receiver.
    static synchronized void sync(Context context, boolean checkDelivery) {
        Context c = context.getApplicationContext();
        Store store = Store.get(c);
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent primary = alarm(c, 1), fallback = alarm(c, 2);
        ZonedDateTime now = ZonedDateTime.now();
        int count = store.pending();
        long next = 0;
        if (store.enabled() && count > 0) {
            long expected = store.prefs.getLong("target", 0);
            if (checkDelivery && Plan.due(now, expected, store.minute(), store.days(), store.last()) && allowed(c)) {
                try {
                    show(c, count);
                    store.prefs.edit().putString("last", now.toLocalDate().toString()).commit();
                } catch (SecurityException ignored) { /* Permission may change during delivery. */ }
            }
            next = Plan.next(now, store.minute(), store.days(), store.last());
        } else {
            c.getSystemService(NotificationManager.class).cancel(NOTE);
        }
        am.cancel(primary);
        am.cancel(fallback);
        store.prefs.edit().putLong("target", next).commit();
        if (next == 0) return;
        if (exact(c)) {
            try {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, primary);
                // Keep a regular alarm if Android revokes exact alarm access while the app is closed.
                if (Build.VERSION.SDK_INT >= 31) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next + 300000L, fallback);
                }
                return;
            } catch (SecurityException ignored) { /* Schedule without special access below. */ }
        }
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, fallback);
    }
    @Override public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        sync(context, true);
    }
}
