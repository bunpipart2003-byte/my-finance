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
        // ซ่อนเนื้อหาในหน้ารายการแอปล่าสุดไว้ก่อน แอปจะปิดให้เองถ้าผู้ใช้ไม่ได้ตั้ง PIN หรือปิดตัวเลือกนี้
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
    }
}
