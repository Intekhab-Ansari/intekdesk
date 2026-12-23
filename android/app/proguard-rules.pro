# Keep JNI native bridge methods invoked from libintekdesk_core.so
-keepclasseswithmembernames class com.intekct.intekdesk.bridge.NativeCore {
    native <methods>;
}
-keep class com.intekct.intekdesk.service.IntekDeskAccessibilityService { *; }
