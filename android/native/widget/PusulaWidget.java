package com.metinerez.yatirimpusulasi;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.widget.RemoteViews;
import org.json.JSONObject;

// Ana ekran widget'ı: uygulamanın en son yazdığı özeti (CapacitorStorage → "widget") gösterir; dokununca uygulamayı açar
public class PusulaWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) { for (int id : ids) draw(ctx, mgr, id); }

    static void refreshAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, PusulaWidget.class));
        for (int id : ids) draw(ctx, mgr, id);
    }

    static void draw(Context ctx, AppWidgetManager mgr, int id) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.pusula_widget);
        String t = "—", d = "", p = "", b = "", at = "Uygulamayı bir kez aç"; boolean up = true, has = false;
        try {
            SharedPreferences sp = ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
            String raw = sp.getString("widget", null);
            if (raw != null) {
                JSONObject o = new JSONObject(raw);
                t = o.optString("v", "—"); d = o.optString("d", ""); p = o.optString("p", ""); b = o.optString("b", ""); at = o.optString("at", "");
                has = o.has("up") && !o.isNull("up"); up = o.optBoolean("up", true);
            }
        } catch (Exception e) { }
        v.setTextViewText(R.id.pw_total, t);
        String ch = (d + (p.isEmpty() ? "" : "  " + p)).trim();
        v.setTextViewText(R.id.pw_change, ch.isEmpty() ? "" : ch + " bugün");
        v.setTextColor(R.id.pw_change, has ? (up ? Color.parseColor("#4ADE80") : Color.parseColor("#F87171")) : Color.parseColor("#9AA3B2"));
        v.setTextViewText(R.id.pw_bes, b.isEmpty() ? "" : "BES " + b);
        v.setTextViewText(R.id.pw_at, at);
        Intent i = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (i != null) v.setOnClickPendingIntent(R.id.pw_root, PendingIntent.getActivity(ctx, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        mgr.updateAppWidget(id, v);
    }
}
