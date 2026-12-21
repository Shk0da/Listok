package ru.listok.daily;

import android.content.*;
import android.database.Cursor;
import android.database.sqlite.*;
import org.json.*;
import java.time.LocalDate;

final class Store extends SQLiteOpenHelper {
    private static Store instance;
    final SharedPreferences prefs;
    static synchronized Store get(Context c) {
        if (instance == null) instance = new Store(c.getApplicationContext());
        return instance;
    }
    private Store(Context c) {
        super(c, "listok.db", null, 1);
        prefs = c.getSharedPreferences("options", Context.MODE_PRIVATE);
    }
    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE task (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, completed TEXT)");
        db.execSQL("CREATE INDEX by_day ON task(completed)");
    }
    @Override public void onUpgrade(SQLiteDatabase db, int from, int to) {
        throw new IllegalStateException("Unsupported schema");
    }
    int pending() {
        try (Cursor rows = getReadableDatabase().rawQuery("SELECT COUNT(*) FROM task WHERE completed IS NULL", null)) {
            rows.moveToFirst();
            return rows.getInt(0);
        }
    }
    boolean enabled() { return prefs.getBoolean("enabled", false); }
    int minute() { return prefs.getInt("minute", 540); }
    int days() { return prefs.getInt("days", 127); }
    String last() { return prefs.getString("last", ""); }

    JSONObject snapshot(Context c, boolean archive) throws JSONException {
        String today = LocalDate.now().toString();
        JSONArray items = new JSONArray();
        String sql = "SELECT id,title,completed FROM task WHERE " + (archive ?
          "completed < ? ORDER BY completed DESC, id DESC" : "completed IS NULL OR completed >= ? ORDER BY id");
        try (Cursor cursor = getReadableDatabase().rawQuery(sql, new String[]{today})) {
            while (cursor.moveToNext()) {
                String date = cursor.getString(2);
                if (archive != Plan.archived(date, today)) continue;
                items.put(new JSONObject().put("id", cursor.getLong(0)).put("text", cursor.getString(1))
                    .put("done", date == null ? "" : date));
            }
        }
        return new JSONObject().put("today", today).put("items", items)
            .put("enabled", enabled()).put("minute", minute()).put("days", days())
            .put("allowed", Reminders.allowed(c)).put("exact", Reminders.exact(c))
            .put("asked", prefs.getBoolean("asked", false));
    }
    static String title(String input) {
        String text = input.trim();
        if (text.isEmpty() || text.length() > 2000) throw new IllegalArgumentException();
        return text;
    }
    void mutate(JSONObject input) throws JSONException {
        SQLiteDatabase db = getWritableDatabase();
        String method = input.getString("op");
        String[] args = {String.valueOf(input.optLong("id", -1))};
        ContentValues values = new ContentValues();
        switch (method) {
            case "add":
                JSONArray lines = input.getJSONArray("lines");
                if (lines.length() == 0 || lines.length() > 500) throw new IllegalArgumentException();
                db.beginTransaction();
                try {
                    for (int i = 0; i < lines.length(); i++) {
                        values.put("title", title(lines.getString(i)));
                        db.insertOrThrow("task", null, values);
                    }
                    db.setTransactionSuccessful();
                } finally { db.endTransaction(); }
                break;
            case "edit":
                values.put("title", title(input.getString("text")));
                if (db.update("task",values,"id=?",args) != 1) throw new IllegalStateException();
                break;
            case "check":
                if (input.getBoolean("checked")) values.put("completed", LocalDate.now().toString());
                else values.putNull("completed");
                if (db.update("task",values,"id=?",args) != 1) throw new IllegalStateException();
                break;
            case "delete":
                db.delete("task","id=?",args);
                break;
            case "options":
                int time = input.getInt("minute"), mask = input.getInt("days");
                if (time < 0 || time > 1439 || mask < 1 || mask > 127) throw new IllegalArgumentException();
                if (!prefs.edit().putBoolean("enabled", input.getBoolean("enabled"))
                  .putInt("minute", time).putInt("days", mask).commit()) throw new IllegalStateException();
                break;
            default: throw new IllegalArgumentException();
        }
    }
}
