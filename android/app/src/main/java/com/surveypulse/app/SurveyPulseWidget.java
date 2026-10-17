package com.surveypulse.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import org.json.JSONObject;

public class SurveyPulseWidget extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_surveypulse);

        // Click on widget opens app
        Intent intent = new Intent(context, MainActivity.class);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);

        // Try reading snapshot from Capacitor Storage / SharedPreferences
        try {
            SharedPreferences prefs = context.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
            String rawJson = prefs.getString("surveypulse_widget_snapshot", null);
            if (rawJson != null) {
                JSONObject obj = new JSONObject(rawJson);
                long pending = obj.optLong("pendingCollection", 0);
                int activeJobs = obj.optInt("activeJobs", 0);

                views.setTextViewText(R.id.widget_pending_amount, "₹" + String.format("%,d", pending));
                views.setTextViewText(R.id.widget_active_jobs, "Active Jobs: " + activeJobs);
            } else {
                views.setTextViewText(R.id.widget_pending_amount, "₹0");
                views.setTextViewText(R.id.widget_active_jobs, "Tap to open app");
            }
        } catch (Exception e) {
            views.setTextViewText(R.id.widget_pending_amount, "₹0");
            views.setTextViewText(R.id.widget_active_jobs, "Tap to open app");
        }

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
