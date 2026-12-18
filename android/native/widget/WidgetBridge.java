package com.metinerez.yatirimpusulasi;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Uygulama özeti yazınca widget'ı hemen yeniler (beklemeden)
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridge extends Plugin {
    @PluginMethod
    public void refresh(PluginCall call) {
        try { PusulaWidget.refreshAll(getContext()); call.resolve(); } catch (Exception e) { call.reject(e.getMessage()); }
    }
}
