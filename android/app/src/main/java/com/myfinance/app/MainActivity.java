package com.myfinance.app;

import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SecurityPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // ซ่อนเนื้อหาในหน้ารายการแอปล่าสุด (และกันการจับภาพหน้าจอ) เพื่อไม่ให้ยอดเงินโผล่
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
    }
}
