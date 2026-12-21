package ru.listok.daily;

import java.time.*;

/** Local calendar dates keep the completion date meaningful when travelling. Monday is bit 0. */
final class Plan {
    static boolean selected(LocalDate date, int days) {
        return (days & (1 << (date.getDayOfWeek().getValue() - 1))) != 0;
    }
    static long next(ZonedDateTime now, int minute, int days, String lastSent) {
        if ((days & 127) == 0 || minute < 0 || minute >= 1440) return 0;
        LocalTime time = LocalTime.of(minute / 60, minute % 60);
        for (int i = 0; i <= 7; ++i) {
            LocalDate day = now.toLocalDate().plusDays(i);
            if (!selected(day, days) || day.toString().equals(lastSent)) continue;
            ZonedDateTime then = day.atTime(time).atZone(now.getZone());
            if (then.isAfter(now) && then.toLocalDate().equals(day)) return then.toInstant().toEpochMilli();
        }
        return 0;
    }
    static boolean due(ZonedDateTime now, long target, int minute, int days, String lastSent) {
        if (target <= 0 || target > now.toInstant().toEpochMilli()) return false;
        LocalDate today = now.toLocalDate();
        ZonedDateTime intended = today.atTime(minute / 60, minute % 60).atZone(now.getZone());
        return target == intended.toInstant().toEpochMilli() && selected(today, days) && !today.toString().equals(lastSent);
    }
    static boolean archived(String completed, String today) {
        return completed != null && !completed.isEmpty() && completed.compareTo(today) < 0;
    }
    static String countLabel(int n) {
        if (n % 100 < 11 || n % 100 > 14) {
            if (n % 10 == 1) return "Осталось " + n + " дело";
            if (n % 10 >= 2 && n % 10 <= 4) return "Осталось " + n + " дела";
        }
        return "Осталось " + n + " дел";
    }
}
