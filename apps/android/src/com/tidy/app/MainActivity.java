package com.tidy.app;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.PowerManager;
import android.os.StatFs;
import android.util.DisplayMetrics;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

/**
 * Tidy for Android.
 *
 * The web app is bundled in assets/web and loaded locally, so it works offline.
 * The native layer exposes ONE bridge: window.TidyNative.
 * It reads real device facts (storage, RAM, battery, network, installed apps)
 * and nothing else - no contacts, no media, no keychain.
 */
public class MainActivity extends Activity {

    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        com.tidy.app.NativeHolder.context = getApplicationContext();
        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setSupportZoom(false);
        WebView.setWebContentsDebuggingEnabled(false);

        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient());
        webView.addJavascriptInterface(new TidyBridge(this), "TidyNative");

        webView.loadUrl("file:///android_asset/web/index.html");
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        super.onBackPressed();
    }

    /* ------------------------------------------------------------------ */

    public static class TidyBridge {
        private final Context context;

        TidyBridge(Context context) {
            this.context = context.getApplicationContext();
        }

        @JavascriptInterface
        public String readDevice() {
            JSONObject out = new JSONObject();
            try {
                out.put("source", "android-native");
                out.put("manufacturer", Build.MANUFACTURER);
                out.put("model", Build.MODEL);
                out.put("device", Build.DEVICE);
                out.put("androidVersion", Build.VERSION.RELEASE);
                out.put("sdk", Build.VERSION.SDK_INT);
                out.put("securityPatch", Build.VERSION.SECURITY_PATCH == null ? "" : Build.VERSION.SECURITY_PATCH);

                DisplayMetrics dm = context.getResources().getDisplayMetrics();
                out.put("screenWidth", dm.widthPixels);
                out.put("screenHeight", dm.heightPixels);
                out.put("density", (double) dm.density);
                android.view.WindowManager wm = (android.view.WindowManager) context.getSystemService(Context.WINDOW_SERVICE);
                out.put("refreshRate", wm == null ? 60d : (double) wm.getDefaultDisplay().getRefreshRate());

                ActivityManager am = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
                if (am != null) {
                    ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
                    am.getMemoryInfo(mi);
                    out.put("totalRamBytes", mi.totalMem);
                    out.put("availRamBytes", mi.availMem);
                    out.put("lowMemory", mi.lowMemory);
                    out.put("lowMemoryThresholdBytes", mi.threshold);
                    out.put("isLowRamDevice", am.isLowRamDevice());
                    out.put("appHeapLimitBytes", am.getMemoryClass() * 1024L * 1024L);
                }

                StatFs internal = new StatFs(Environment.getDataDirectory().getAbsolutePath());
                long blockSize = internal.getBlockSizeLong();
                long totalBytes = internal.getBlockCountLong() * blockSize;
                long freeBytes = internal.getAvailableBlocksLong() * blockSize;
                out.put("internalTotalBytes", totalBytes);
                out.put("internalFreeBytes", freeBytes);
                out.put("internalUsedBytes", totalBytes - freeBytes);

                JSONArray volumes = new JSONArray();
                File[] roots = context.getExternalFilesDirs(null);
                if (roots != null) {
                    for (File root : roots) {
                        if (root == null) continue;
                        StatFs stat = new StatFs(root.getAbsolutePath());
                        JSONObject vol = new JSONObject();
                        vol.put("path", root.getAbsolutePath());
                        vol.put("totalBytes", stat.getBlockCountLong() * stat.getBlockSizeLong());
                        vol.put("freeBytes", stat.getAvailableBlocksLong() * stat.getBlockSizeLong());
                        vol.put("removable", Environment.isExternalStorageRemovable(root));
                        volumes.put(vol);
                    }
                }
                out.put("volumes", volumes);

                BatteryManager bm = (BatteryManager) context.getSystemService(Context.BATTERY_SERVICE);
                if (bm != null) {
                    out.put("batteryLevel", bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY));
                    out.put("chargeCounterMicroAh", bm.getLongProperty(BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER));
                    out.put("currentNowMicroA", bm.getLongProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW));
                }
                PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
                out.put("powerSaveMode", pm != null && pm.isPowerSaveMode());
                out.put("thermalStatus", thermalStatus(pm));

                ConnectivityManager cm = (ConnectivityManager) context.getSystemService(Context.CONNECTIVITY_SERVICE);
                if (cm != null) {
                    NetworkCapabilities caps = cm.getNetworkCapabilities(cm.getActiveNetwork());
                    JSONObject net = new JSONObject();
                    net.put("connected", caps != null);
                    if (caps != null) {
                        net.put("wifi", caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI));
                        net.put("cellular", caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR));
                        net.put("vpn", caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN));
                        net.put("metered", !caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED));
                        net.put("downstreamKbps", caps.getLinkDownstreamBandwidthKbps());
                    }
                    out.put("network", net);
                }

                out.put("apps", installedApps(context));
            } catch (Exception e) {
                try {
                    out.put("error", e.getClass().getSimpleName() + ": " + e.getMessage());
                } catch (Exception ignored) {
                }
            }
            return out.toString();
        }

        @JavascriptInterface
        public void openStorageSettings() {
            open("android.settings.INTERNAL_STORAGE_SETTINGS");
        }

        @JavascriptInterface
        public void openAppListSettings() {
            open("android.settings.MANAGE_APPLICATIONS_SETTINGS");
        }

        @JavascriptInterface
        public void openBatterySettings() {
            open("android.settings.BATTERY_SAVER_SETTINGS");
        }

        @JavascriptInterface
        public void openDataUsageSettings() {
            open("android.settings.DATA_USAGE_SETTINGS");
        }

        @JavascriptInterface
        public void showToast(String message) {
            Toast.makeText(context, String.valueOf(message), Toast.LENGTH_SHORT).show();
        }

        private void open(String action) {
            try {
                Intent intent = new Intent(action);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(intent);
            } catch (Exception e) {
                try {
                    Intent fallback = new Intent(android.provider.Settings.ACTION_SETTINGS);
                    fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    context.startActivity(fallback);
                } catch (Exception ignored) {
                }
            }
        }

        private static String thermalStatus(PowerManager pm) {
            if (pm == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return "unknown";
            try {
                switch (pm.getCurrentThermalStatus()) {
                    case PowerManager.THERMAL_STATUS_NONE: return "none";
                    case PowerManager.THERMAL_STATUS_LIGHT: return "light";
                    case PowerManager.THERMAL_STATUS_MODERATE: return "moderate";
                    case PowerManager.THERMAL_STATUS_SEVERE: return "severe";
                    case PowerManager.THERMAL_STATUS_CRITICAL: return "critical";
                    case PowerManager.THERMAL_STATUS_EMERGENCY: return "emergency";
                    case PowerManager.THERMAL_STATUS_SHUTDOWN: return "shutdown";
                    default: return "unknown";
                }
            } catch (Throwable t) {
                return "unknown";
            }
        }

        private static JSONArray installedApps(Context context) {
            JSONArray array = new JSONArray();
            try {
                PackageManager pm = context.getPackageManager();
                Intent main = new Intent(Intent.ACTION_MAIN, null);
                main.addCategory(Intent.CATEGORY_LAUNCHER);
                List<ResolveInfo> resolved = pm.queryIntentActivities(main, 0);
                List<JSONObject> entries = new ArrayList<>();
                for (ResolveInfo info : resolved) {
                    try {
                        ApplicationInfo app = info.activityInfo.applicationInfo;
                        if (app == null) continue;
                        android.content.pm.PackageInfo pi = pm.getPackageInfo(app.packageName, 0);
                        JSONObject entry = new JSONObject();
                        entry.put("label", String.valueOf(pm.getApplicationLabel(app)));
                        entry.put("package", app.packageName);
                        entry.put("apkBytes", new File(app.sourceDir).length());
                        entry.put("system", (app.flags & ApplicationInfo.FLAG_SYSTEM) != 0);
                        entry.put("installTime", pi.firstInstallTime);
                        entry.put("lastUpdate", pi.lastUpdateTime);
                        entries.add(entry);
                    } catch (Exception ignored) {
                    }
                }
                Collections.sort(entries, new Comparator<JSONObject>() {
                    @Override
                    public int compare(JSONObject a, JSONObject b) {
                        return Long.compare(b.optLong("apkBytes"), a.optLong("apkBytes"));
                    }
                });
                for (int i = 0; i < Math.min(entries.size(), 40); i++) array.put(entries.get(i));
            } catch (Exception ignored) {
            }
            return array;
        }
    }

}
