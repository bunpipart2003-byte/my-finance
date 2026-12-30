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
        // กันแคปหน้าจอเป็นตัวเลือกในตั้งค่า (ค่าเริ่มต้นปิด แคปหน้าจอได้ตามปกติ) ดู SecurityPlugin.setScreenGuard
    }
}
