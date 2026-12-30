package com.myfinance.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/** วิดเจ็ตหน้าจอหลัก: แสดงยอดเงินคงเหลือและหนี้คงเหลือที่แอปส่งมาล่าสุด แตะแล้วเปิดแอป */
public class BalanceWidget extends AppWidgetProvider {
    static final String PREFS = "mf_widget";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) render(ctx, mgr, id);
    }

    static void render(Context ctx, AppWidgetManager mgr, int id) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_balance);
        v.setTextViewText(R.id.widget_balance, p.getString("balance", "เปิดแอปเพื่อแสดงยอด"));
        v.setTextViewText(R.id.widget_debt, p.getString("debt", "-"));
        v.setTextViewText(R.id.widget_updated, p.getString("updated", ""));
        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.widget_root, pi);
        mgr.updateAppWidget(id, v);
    }

    static void refreshAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, BalanceWidget.class));
        for (int id : ids) render(ctx, mgr, id);
    }
}
