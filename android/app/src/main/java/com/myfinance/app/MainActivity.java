package com.myfinance.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SecurityPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // ไม่ใช้ FLAG_SECURE: ผู้ใช้แคปหน้าจอและอัดหน้าจอได้ตามปกติ
    }
}
