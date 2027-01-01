package com.intekct.intekdesk

import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageInstaller
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.util.Base64
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.Devices
import androidx.compose.material.icons.rounded.Gamepad
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.SettingsRemote
import androidx.compose.ui.graphics.Brush
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import com.intekct.intekdesk.bridge.NativeCore
import com.intekct.intekdesk.service.IntekDeskAccessibilityService
import com.intekct.intekdesk.service.ScreenShareService
import com.intekct.intekdesk.ui.RemoteSessionOverlay
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.File
import java.io.FileOutputStream
import java.io.InputStreamReader
import java.io.PrintWriter
import java.net.HttpURLConnection
import java.net.InetSocketAddress
import java.net.Socket
import java.net.URL
import java.util.concurrent.TimeUnit
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import kotlin.random.Random

private val IntekNavy = Color(0xFF040B18)
private val IntekSurface = Color(0xFF0A162B)
private val IntekSurfaceAlt = Color(0xFF112240)
private val IntekBorder = Color(0xFF1E3256)
private val IntekRoyalBlue = Color(0xFF0A7AFF)
private val IntekCyan = Color(0xFF38BDF8)
private val IntekSlate = Color(0xFF94A3B8)
private val IntekGreen = Color(0xFF10B981)
private val IntekRed = Color(0xFFEF4444)

private data class IntekPalette(
    val isLight: Boolean,
    val bg: Color,
    val card: Color,
    val cardAlt: Color,
    val border: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val accent: Color,
    val accentSoft: Color,
    val green: Color,
    val red: Color,
)

private val LightPalette = IntekPalette(
    isLight = true,
    bg = Color(0xFFF4F7FB),
    card = Color(0xFFFFFFFF),
    cardAlt = Color(0xFFF8FAFC),
    border = Color(0xFFE2E8F0),
    textPrimary = Color(0xFF0F172A),
    textSecondary = Color(0xFF64748B),
    accent = IntekRoyalBlue,
    accentSoft = Color(0xFF0A7AFF),
    green = Color(0xFF059669),
    red = Color(0xFFDC2626),
)

private val DarkPalette = IntekPalette(
    isLight = false,
    bg = IntekNavy,
    card = IntekSurface,
    cardAlt = IntekSurfaceAlt,
    border = IntekBorder,
    textPrimary = Color.White,
    textSecondary = IntekSlate,
    accent = IntekRoyalBlue,
    accentSoft = IntekCyan,
    green = Color(0xFF34D399),
    red = Color(0xFFF87171),
)

private val LocalIntekPalette = compositionLocalOf { LightPalette }

private val IntekColorScheme = darkColorScheme(
    primary = IntekRoyalBlue,
    background = IntekNavy,
    surface = IntekSurface,
    onPrimary = Color.White,
    onBackground = Color.White,
)

private val IntekLightColorScheme = lightColorScheme(
    primary = IntekRoyalBlue,
    background = Color(0xFFF4F7FB),
    surface = Color.White,
    onPrimary = Color.White,
    onBackground = Color(0xFF0F172A),
)

private data class SavedPeer(
    val id: String,
    val name: String,
    val os: String,
    val mode: String,
    val latency: String
)

private val SAMPLE_PEERS = listOf(
    SavedPeer("814-209-663", "Studio Workstation", "Windows 11 Pro", "P2P QUIC", "7 ms"),
    SavedPeer("590-143-827", "MacBook Pro M4", "macOS Sequoia", "P2P QUIC", "11 ms"),
    SavedPeer("935-772-118", "Home Lab Server", "Ubuntu 24.04", "Blind Relay", "24 ms"),
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = 0xFF050E1E.toInt()
        window.navigationBarColor = 0xFF0A1428.toInt()
        setContent {
            MaterialTheme(colorScheme = IntekColorScheme) {
                var showSplash by remember { mutableStateOf(true) }
                var pointerDownPos by remember { mutableStateOf<Pair<Float, Float>?>(null) }
    var pointerDownAt by remember { mutableStateOf(0L) }

    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                appScope.launch {
                    val update = fetchLatestVersion()
                    if (update != null && isNewerVersion(update.first, installedVersion)) {
                        latestVersion = update.first
                        latestUrl = update.second
                    }
                }
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    LaunchedEffect(Unit) {
                    delay(950)
                    showSplash = false
                }
                Box(modifier = Modifier.fillMaxSize().background(IntekNavy)) {
                    IntekDeskApp()
                    AnimatedVisibility(
                        visible = showSplash,
                        enter = fadeIn(tween(150)),
                        exit = fadeOut(tween(420))
                    ) {
                        IntekSplashOverlay()
                    }
                }
            }
        }
    }
}

private fun generateLocalId(): String {
    if (NativeCore.isLoaded) {
        return NativeCore.nativeGenerateDeviceId()
    }
    val a = Random.nextInt(100, 999)
    val b = Random.nextInt(100, 999)
    val c = Random.nextInt(100, 999)
    return "$a-$b-$c"
}

@Composable
private fun IntekSplashOverlay() {
    val iconScale = remember { Animatable(0.72f) }
    val contentAlpha = remember { Animatable(0f) }

    var pointerDownPos by remember { mutableStateOf<Pair<Float, Float>?>(null) }
    var pointerDownAt by remember { mutableStateOf(0L) }

    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                appScope.launch {
                    val update = fetchLatestVersion()
                    if (update != null && isNewerVersion(update.first, installedVersion)) {
                        latestVersion = update.first
                        latestUrl = update.second
                    }
                }
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    LaunchedEffect(Unit) {
        launch {
            iconScale.animateTo(
                targetValue = 1f,
                animationSpec = spring(
                    dampingRatio = Spring.DampingRatioMediumBouncy,
                    stiffness = Spring.StiffnessMediumLow
                )
            )
        }
        contentAlpha.animateTo(1f, animationSpec = tween(450))
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(IntekNavy),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.alpha(contentAlpha.value)
        ) {
            Box(
                modifier = Modifier
                    .size(116.dp)
                    .scale(iconScale.value)
                    .clip(RoundedCornerShape(28.dp))
                    .background(IntekRoyalBlue.copy(alpha = 0.14f))
                    .border(1.dp, IntekRoyalBlue.copy(alpha = 0.35f), RoundedCornerShape(28.dp)),
                contentAlignment = Alignment.Center
            ) {
                Image(
                    painter = painterResource(id = R.drawable.ic_intekdesk),
                    contentDescription = "IntekDesk Logo",
                    modifier = Modifier
                        .size(92.dp)
                        .clip(RoundedCornerShape(22.dp))
                )
            }
            Spacer(modifier = Modifier.height(18.dp))
            Text(
                text = buildAnnotatedString {
                    withStyle(SpanStyle(color = Color.White)) { append("Intek") }
                    withStyle(SpanStyle(color = IntekRoyalBlue)) { append("Desk") }
                },
                fontSize = 32.sp,
                fontWeight = FontWeight.ExtraBold
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "ANY DEVICE · ZERO LIMITS",
                color = IntekSlate,
                fontSize = 11.sp,
                letterSpacing = 2.4.sp,
                fontFamily = FontFamily.Monospace
            )
        }
    }
}

private data class IncomingConnectRequest(
    val fromId: String,
    val fromName: String,
    val sasCode: String
)

@Composable
private fun IntekDeskApp() {
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences("intekdesk_prefs", Context.MODE_PRIVATE) }
    var isLightTheme by remember {
        mutableStateOf(prefs.getBoolean("app_theme_light", true))
    }
    val pal = if (isLightTheme) LightPalette else DarkPalette
    var selectedTab by remember { mutableIntStateOf(0) }
    var myDeviceId by remember {
        mutableStateOf(
            prefs.getString("device_id", null) ?: generateLocalId().also {
                prefs.edit().putString("device_id", it).apply()
            }
        )
    }
    var myDeviceName by remember {
        val defaultName = Build.MODEL?.takeIf { it.isNotBlank() } ?: "Android Phone"
        mutableStateOf(
            prefs.getString("device_name", null) ?: defaultName.also {
                prefs.edit().putString("device_name", it).apply()
            }
        )
    }
    var serverAddr by remember {
        val saved = prefs.getString("server_addr", null)
        val migrated = prefs.getBoolean("relay_migrated_v3", false)
        val isOld = saved == null || saved == "127.0.0.1:21116" || saved.startsWith("192.168.") || saved.startsWith("ws://192.168.") || saved.contains("intekdesk-relay.onrender.com")
        val initial = if (saved != null && (migrated || !isOld) && !saved.contains("intekdesk-relay.onrender.com")) {
            saved
        } else {
            "wss://intekdesk-relay.ansariintekhab47.workers.dev".also {
                prefs.edit().putString("server_addr", it).putBoolean("relay_migrated_v3", true).apply()
            }
        }
        mutableStateOf(initial)
    }
    val devicePubKey = remember {
        prefs.getString("device_pubkey", null) ?: java.util.UUID.randomUUID().toString().replace("-", "").also {
            prefs.edit().putString("device_pubkey", it).apply()
        }
    }
    var targetId by remember {
        val uri = (context as? android.app.Activity)?.intent?.data
        val initialTarget = if (uri != null && uri.scheme == "intekdesk" && uri.host == "connect") {
            val raw = (uri.lastPathSegment ?: "").filter { it.isDigit() }.take(9)
            raw.chunked(3).joinToString(" ")
        } else {
            ""
        }
        mutableStateOf(initialTarget)
    }
    var statusText by remember { mutableStateOf("Connecting…") }
    var statusColor by remember { mutableStateOf(IntekSlate) }
    var isBusy by remember { mutableStateOf(false) }
    var activeSessionPeer by remember { mutableStateOf<String?>(null) }
    var isHostingSession by remember { mutableStateOf(false) }
    var minimizeShareCard by remember { mutableStateOf(false) }
    var incomingViewerFrame by remember { mutableStateOf<Bitmap?>(null) }
    var relaySender by remember { mutableStateOf<((String) -> Unit)?>(null) }
    var incomingRequest by remember { mutableStateOf<IncomingConnectRequest?>(null) }
    val appScope = rememberCoroutineScope()

    var latestVersion by remember { mutableStateOf<String?>(null) }
    var latestUrl by remember { mutableStateOf("https://intekdesk.vercel.app/#downloads") }
    val mediaProjectionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { res ->
        if (res.resultCode == Activity.RESULT_OK && res.data != null) {
            val svcIntent = Intent(context, ScreenShareService::class.java).apply {
                action = ScreenShareService.ACTION_START
                putExtra(ScreenShareService.EXTRA_RESULT_CODE, res.resultCode)
                putExtra(ScreenShareService.EXTRA_DATA, res.data)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(svcIntent)
            } else {
                context.startService(svcIntent)
            }
        }
    }

    LaunchedEffect(activeSessionPeer, relaySender, myDeviceId) {
        val peer = activeSessionPeer
        val sender = relaySender
        if (peer != null && sender != null) {
            ScreenShareService.onFrameEncoded = { w, h, b64 ->
                appScope.launch(Dispatchers.IO) {
                    try {
                        val frameJson = JSONObject()
                            .put("kind", "frame")
                            .put("w", w)
                            .put("h", h)
                            .put("jpeg", b64)
                            .toString()
                        val msg = JSONObject()
                            .put("type", "RelayData")
                            .put("from_id", myDeviceId)
                            .put("to_id", peer)
                            .put("ciphertext_hex", frameJson)
                            .toString()
                        sender(msg)
                    } catch (_: Exception) {
                    }
                }
            }
        } else {
            ScreenShareService.onFrameEncoded = null
        }
    }
    val installedVersion = remember {
        try {
            val info = context.packageManager.getPackageInfo(context.packageName, 0)
            info.versionName ?: "0.2.2"
        } catch (_: Exception) {
            "0.2.2"
        }
    }

    var pointerDownPos by remember { mutableStateOf<Pair<Float, Float>?>(null) }
    var pointerDownAt by remember { mutableStateOf(0L) }

    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                appScope.launch {
                    val update = fetchLatestVersion()
                    if (update != null && isNewerVersion(update.first, installedVersion)) {
                        latestVersion = update.first
                        latestUrl = update.second
                    }
                }
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    LaunchedEffect(Unit) {
        while (true) {
            val update = fetchLatestVersion()
            if (update != null && isNewerVersion(update.first, installedVersion)) {
                latestVersion = update.first
                latestUrl = update.second
            }
            delay(60_000L)
        }
    }

    LaunchedEffect(serverAddr, myDeviceId) {
        val handleRelayLine: suspend (String) -> Unit = { line ->
            val obj = JSONObject(line)
            when (obj.optString("type")) {
                "ConnectRequest" -> {
                    val fromId = obj.optString("from_id")
                    val fromName = obj.optString("from_name", "Remote Peer ($fromId)")
                    val sasCode = obj.optString("sas_code", "")
                    withContext(Dispatchers.Main) {
                        incomingRequest = IncomingConnectRequest(fromId, fromName, sasCode)
                    }
                }
                "ConnectResponse" -> {
                    val fromId = obj.optString("from_id")
                    val accepted = obj.optBoolean("accepted", false)
                    val reason = obj.optString("reason", "Connection declined")
                    withContext(Dispatchers.Main) {
                        isBusy = false
                        if (accepted) {
                            statusText = "Connected to $fromId"
                            statusColor = IntekGreen
                            isHostingSession = false
                            activeSessionPeer = fromId
                        } else {
                            statusText = reason
                            statusColor = IntekRed
                        }
                    }
                }
                "RelayData" -> {
                    val payloadRaw = obj.optString("ciphertext_hex", "")
                    if (payloadRaw.startsWith("{")) {
                        try {
                            val p = JSONObject(payloadRaw)
                            val svc = IntekDeskAccessibilityService.instance
                            val sw = ScreenShareService.screenWidth.toFloat()
                            val sh = ScreenShareService.screenHeight.toFloat()
                            when (p.optString("kind")) {
                                "tap" -> {
                                    val nx = p.optDouble("nx", 0.5).toFloat().coerceIn(0f, 1f)
                                    val ny = p.optDouble("ny", 0.5).toFloat().coerceIn(0f, 1f)
                                    svc?.dispatchTap(nx * sw, ny * sh)
                                }
                                "mouse_down" -> {
                                    val button = p.optInt("button", 0)
                                    if (button == 1) {
                                        svc?.performSystemAction("back")
                                    } else {
                                        val nx = p.optDouble("nx", 0.5).toFloat().coerceIn(0f, 1f)
                                        val ny = p.optDouble("ny", 0.5).toFloat().coerceIn(0f, 1f)
                                        pointerDownPos = nx to ny
                                        pointerDownAt = System.currentTimeMillis()
                                    }
                                }
                                "mouse_up" -> {
                                    val button = p.optInt("button", 0)
                                    if (button != 1) {
                                        val nx = p.optDouble("nx", 0.5).toFloat().coerceIn(0f, 1f)
                                        val ny = p.optDouble("ny", 0.5).toFloat().coerceIn(0f, 1f)
                                        val start = pointerDownPos
                                        pointerDownPos = null
                                        if (start != null) {
                                            val dx = (nx - start.first) * sw
                                            val dy = (ny - start.second) * sh
                                            val dist = kotlin.math.hypot(dx, dy)
                                            if (dist < 18f) {
                                                val held = System.currentTimeMillis() - pointerDownAt
                                                svc?.dispatchTap(nx * sw, ny * sh, if (held > 450L) 600L else 65L)
                                            } else {
                                                svc?.dispatchSwipe(
                                                    start.first * sw,
                                                    start.second * sh,
                                                    nx * sw,
                                                    ny * sh,
                                                    220L
                                                )
                                            }
                                        } else {
                                            svc?.dispatchTap(nx * sw, ny * sh)
                                        }
                                    }
                                }
                                "wheel" -> {
                                    val dy = p.optDouble("dy", 0.0).toFloat()
                                    if (dy != 0f) {
                                        val yStart = 0.55f * sh
                                        val yEnd = (0.55f + dy.coerceIn(-1f, 1f) * 0.25f).coerceIn(0.15f, 0.85f) * sh
                                        svc?.dispatchSwipe(0.5f * sw, yStart, 0.5f * sw, yEnd, 180L)
                                    }
                                }
                                "key_down" -> {
                                    when (p.optInt("keycode", 0)) {
                                        91, 92 -> svc?.performSystemAction("home")
                                        27 -> svc?.performSystemAction("back")
                                    }
                                }
                                "swipe" -> {
                                    val x1 = p.optDouble("nx1", 0.5).toFloat().coerceIn(0f, 1f) * sw
                                    val y1 = p.optDouble("ny1", 0.5).toFloat().coerceIn(0f, 1f) * sh
                                    val x2 = p.optDouble("nx2", 0.5).toFloat().coerceIn(0f, 1f) * sw
                                    val y2 = p.optDouble("ny2", 0.5).toFloat().coerceIn(0f, 1f) * sh
                                    svc?.dispatchSwipe(x1, y1, x2, y2)
                                }
                                "action" -> {
                                    svc?.performSystemAction(p.optString("action", ""))
                                }
                                "frame" -> {
                                    val b64 = p.optString("jpeg", "")
                                    if (b64.isNotEmpty()) {
                                        val bytes = Base64.decode(b64, Base64.DEFAULT)
                                        val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                                        if (bmp != null) {
                                            withContext(Dispatchers.Main) {
                                                incomingViewerFrame = bmp
                                            }
                                        }
                                    }
                                }
                            }
                        } catch (_: Exception) {
                        }
                    }
                }
                "IdConflict" -> {
                    val assigned = obj.optString("assigned_id", "")
                    if (assigned.isNotEmpty()) {
                        prefs.edit().putString("device_id", assigned).apply()
                        withContext(Dispatchers.Main) {
                            myDeviceId = assigned
                        }
                    }
                }
                "SessionEnd" -> {
                    val fromId = obj.optString("from_id")
                    withContext(Dispatchers.Main) {
                        if (activeSessionPeer?.replace("-", "") == fromId.replace("-", "")) {
                            activeSessionPeer = null
                            minimizeShareCard = false
                            incomingViewerFrame = null
                            context.startService(
                                Intent(context, ScreenShareService::class.java).apply {
                                    action = ScreenShareService.ACTION_STOP
                                }
                            )
                            statusText = "Session ended"
                            statusColor = pal.textSecondary
                        }
                    }
                }
            }
        }

        withContext(Dispatchers.IO) {
            val addr = serverAddr.trim()
            if (addr.startsWith("ws://") || addr.startsWith("wss://")) {
                val client = OkHttpClient.Builder()
                    .pingInterval(20, TimeUnit.SECONDS)
                    .connectTimeout(6, TimeUnit.SECONDS)
                    .readTimeout(0, TimeUnit.MILLISECONDS)
                    .build()
                while (true) {
                    val closedLatch = kotlinx.coroutines.CompletableDeferred<Unit>()
                    val req = Request.Builder().url(addr).build()
                    val ws = client.newWebSocket(req, object : WebSocketListener() {
                        override fun onOpen(webSocket: WebSocket, response: Response) {
                            relaySender = { msg -> webSocket.send(msg) }
                            webSocket.send(
                                JSONObject()
                                    .put("type", "Register")
                                    .put("device_id", myDeviceId)
                                    .put("pubkey_hex", devicePubKey)
                                    .toString()
                            )
                            appScope.launch(Dispatchers.Main) {
                                if (!isBusy) {
                                    statusText = "Online · Ready to Connect"
                                    statusColor = pal.green
                                }
                            }
                        }

                        override fun onMessage(webSocket: WebSocket, text: String) {
                            appScope.launch(Dispatchers.IO) {
                                try {
                                    handleRelayLine(text)
                                } catch (_: Exception) {
                                }
                            }
                        }

                        override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                            relaySender = null
                            closedLatch.complete(Unit)
                        }

                        override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                            relaySender = null
                            appScope.launch(Dispatchers.Main) {
                                if (!isBusy) {
                                    statusText = "Offline · Check Internet"
                                    statusColor = pal.red
                                }
                            }
                            closedLatch.complete(Unit)
                        }
                    })
                    try {
                        closedLatch.await()
                    } catch (e: kotlinx.coroutines.CancellationException) {
                        ws.close(1000, "reconnecting")
                        throw e
                    }
                    delay(3000)
                }
            } else {
                while (true) {
                    try {
                        val parts = addr.split(":")
                        val host = parts.getOrNull(0)?.takeIf { it.isNotBlank() } ?: "127.0.0.1"
                        val port = parts.getOrNull(1)?.toIntOrNull() ?: 21116
                        Socket().use { socket ->
                            socket.connect(InetSocketAddress(host, port), 3500)
                            val writer = PrintWriter(socket.getOutputStream(), true)
                            val reader = BufferedReader(InputStreamReader(socket.getInputStream()))
                            relaySender = { msg -> synchronized(writer) { writer.println(msg) } }

                            val reg = JSONObject()
                                .put("type", "Register")
                                .put("device_id", myDeviceId)
                                .put("pubkey_hex", devicePubKey)
                            writer.println(reg.toString())

                            withContext(Dispatchers.Main) {
                                if (!isBusy) {
                                    statusText = "Online · Ready to Connect"
                                    statusColor = pal.green
                                }
                            }

                            while (true) {
                                val line = reader.readLine() ?: break
                                handleRelayLine(line)
                            }
                        }
                    } catch (_: Exception) {
                        relaySender = null
                        withContext(Dispatchers.Main) {
                            if (!isBusy) {
                                statusText = "Offline · Check Internet"
                                statusColor = pal.red
                            }
                        }
                    }
                    delay(3000)
                }
            }
        }
    }

    val activityWindow = (context as? android.app.Activity)?.window
    LaunchedEffect(isLightTheme) {
        activityWindow?.statusBarColor = if (isLightTheme) 0xFFF4F7FB.toInt() else 0xFF050E1E.toInt()
        activityWindow?.navigationBarColor = if (isLightTheme) 0xFFFFFFFF.toInt() else 0xFF0A1428.toInt()
        if (activityWindow != null) {
            androidx.core.view.WindowCompat.getInsetsController(activityWindow, activityWindow.decorView)
                .isAppearanceLightStatusBars = isLightTheme
        }
    }

    CompositionLocalProvider(LocalIntekPalette provides pal) {
    MaterialTheme(colorScheme = if (isLightTheme) IntekLightColorScheme else IntekColorScheme) {
    Scaffold(
        containerColor = pal.bg,
        bottomBar = {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(pal.bg)
                    .padding(horizontal = 20.dp, vertical = 14.dp),
                contentAlignment = Alignment.Center
            ) {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = pal.card,
                    shadowElevation = 10.dp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, pal.border, RoundedCornerShape(24.dp))
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 8.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceEvenly,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        val items = listOf(
                            Triple(0, "Home", Icons.Rounded.Devices),
                            Triple(1, "Control", Icons.Rounded.SettingsRemote),
                            Triple(2, "Privacy", Icons.Rounded.Security)
                        )
                        items.forEach { (index, label, icon) ->
                            val selected = selectedTab == index
                            Row(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(16.dp))
                                    .background(if (selected) pal.accent else Color.Transparent)
                                    .clickable { selectedTab = index }
                                    .padding(horizontal = 16.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    imageVector = icon,
                                    contentDescription = label,
                                    tint = if (selected) Color.White else pal.textSecondary,
                                    modifier = Modifier.size(18.dp)
                                )
                                if (selected) {
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = label,
                                        color = Color.White,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 18.dp, vertical = 16.dp)
        ) {
            AppHeader(
                latestVersion = latestVersion,
                latestUrl = latestUrl,
                isLightTheme = isLightTheme,
                onToggleTheme = {
                    isLightTheme = !isLightTheme
                    prefs.edit().putBoolean("app_theme_light", isLightTheme).apply()
                }
            )
            Spacer(modifier = Modifier.height(12.dp))
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, pal.border, RoundedCornerShape(14.dp)),
                shape = RoundedCornerShape(14.dp),
                color = pal.card
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Box(
                            modifier = Modifier
                                .size(8.dp)
                                .clip(CircleShape)
                                .background(statusColor)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = statusText,
                            color = pal.textPrimary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(pal.accent.copy(alpha = 0.12f))
                            .padding(horizontal = 8.dp, vertical = 3.dp)
                    ) {
                        Text(
                            text = "Free & Unlimited",
                            color = pal.accent,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1
                        )
                    }
                }
            }
            Spacer(modifier = Modifier.height(14.dp))
            if (activeSessionPeer != null && isHostingSession && minimizeShareCard) {
                Spacer(modifier = Modifier.height(10.dp))
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, IntekGreen.copy(alpha = 0.5f), RoundedCornerShape(14.dp))
                        .clickable { minimizeShareCard = false },
                    shape = RoundedCornerShape(14.dp),
                    color = IntekSurfaceAlt
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                            Box(
                                modifier = Modifier
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(IntekGreen)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "Sharing to $activeSessionPeer",
                                color = Color.White,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1
                            )
                        }
                        Button(
                            onClick = {
                                val peer = activeSessionPeer
                                val sender = relaySender
                                activeSessionPeer = null
                                minimizeShareCard = false
                                context.startService(
                                    Intent(context, ScreenShareService::class.java).apply {
                                        action = ScreenShareService.ACTION_STOP
                                    }
                                )
                                if (peer != null) {
                                    appScope.launch(Dispatchers.IO) {
                                        sender?.invoke(
                                            JSONObject()
                                                .put("type", "SessionEnd")
                                                .put("from_id", myDeviceId)
                                                .put("to_id", peer)
                                                .toString()
                                        )
                                    }
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = IntekRed),
                            shape = RoundedCornerShape(8.dp)
                        ) {
                            Text("Stop", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
            Spacer(modifier = Modifier.height(18.dp))

            Crossfade(targetState = selectedTab, animationSpec = tween(220), label = "tab") { currentTab ->
                Column {
                    when (currentTab) {
                        0 -> DevicesTab(
                            myDeviceId = myDeviceId,
                            myDeviceName = myDeviceName,
                            onNameChange = { nextName ->
                                myDeviceName = nextName
                                prefs.edit().putString("device_name", nextName).apply()
                            },
                            onRotateId = {
                                val next = generateLocalId()
                                myDeviceId = next
                                prefs.edit().putString("device_id", next).apply()
                            },
                            serverAddr = serverAddr,
                            onServerChange = {
                                serverAddr = it
                                prefs.edit().putString("server_addr", it).apply()
                            },
                            targetId = targetId,
                            onTargetChange = { targetId = it },
                            statusText = statusText,
                            statusColor = statusColor,
                            isBusy = isBusy,
                            onStatusUpdate = { text, color, busy ->
                                statusText = text
                                statusColor = color
                                isBusy = busy
                            },
                            onLaunchStream = { peerId ->
                                val clean = peerId.trim()
                                if (clean.isNotEmpty()) {
                                    val sender = relaySender
                                    if (sender == null) {
                                        statusText = "Offline — Check Internet"
                                        statusColor = IntekRed
                                    } else {
                                        val sas = clean.replace("-", "").take(6)
                                        isBusy = true
                                        statusText = "Waiting for $clean to allow…"
                                        statusColor = IntekRoyalBlue
                                        appScope.launch(Dispatchers.IO) {
                                            val req = JSONObject()
                                                .put("type", "ConnectRequest")
                                                .put("from_id", myDeviceId)
                                                .put("to_id", clean)
                                                .put("from_name", myDeviceName.ifBlank { "Android ($myDeviceId)" })
                                                .put("sas_code", sas)
                                            sender(req.toString())
                                        }
                                    }
                                }
                            }
                        )
                        1 -> ControlTab()
                        2 -> SecurityTab(
                            installedVersion = installedVersion,
                            latestVersion = latestVersion,
                            latestUrl = latestUrl,
                            onCheckUpdate = {
                                val update = fetchLatestVersion()
                                if (update != null && isNewerVersion(update.first, installedVersion)) {
                                    latestVersion = update.first
                                    latestUrl = update.second
                                    "Update available: v${update.first}"
                                } else {
                                    "You are on the latest version (v$installedVersion)"
                                }
                            }
                        )
                    }
                }
            }
        }
    }

    incomingRequest?.let { req ->
        val formattedSas = if (req.sasCode.length == 6) {
            "${req.sasCode.substring(0, 3)} ${req.sasCode.substring(3, 6)}"
        } else {
            req.sasCode
        }
        AlertDialog(
            onDismissRequest = {
                val sender = relaySender
                incomingRequest = null
                appScope.launch(Dispatchers.IO) {
                    sender?.invoke(
                        JSONObject()
                            .put("type", "ConnectResponse")
                            .put("from_id", myDeviceId)
                            .put("to_id", req.fromId)
                            .put("accepted", false)
                            .put("reason", "Declined on Android")
                            .toString()
                    )
                }
            },
            containerColor = IntekSurface,
            titleContentColor = Color.White,
            textContentColor = IntekSlate,
            title = { Text("Someone Wants to Connect", fontWeight = FontWeight.Bold) },
            text = {
                Column {
                    Text("${req.fromName} wants to view and control your screen.", color = Color.White)
                    Spacer(modifier = Modifier.height(8.dp))
                    Text("Device ID: ${req.fromId}", fontFamily = FontFamily.Monospace, color = IntekCyan)
                    if (formattedSas.isNotEmpty()) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Text("Security Code: $formattedSas", fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = IntekGreen)
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val sender = relaySender
                        incomingRequest = null
                        isHostingSession = true
                        activeSessionPeer = req.fromId
                        appScope.launch(Dispatchers.IO) {
                            sender?.invoke(
                                JSONObject()
                                    .put("type", "ConnectResponse")
                                    .put("from_id", myDeviceId)
                                    .put("to_id", req.fromId)
                                    .put("accepted", true)
                                    .toString()
                            )
                        }
                        val mgr = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
                        mediaProjectionLauncher.launch(mgr.createScreenCaptureIntent())
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = IntekGreen)
                ) {
                    Text("Allow & Share", color = IntekNavy, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(
                    onClick = {
                        val sender = relaySender
                        incomingRequest = null
                        appScope.launch(Dispatchers.IO) {
                            sender?.invoke(
                                JSONObject()
                                    .put("type", "ConnectResponse")
                                    .put("from_id", myDeviceId)
                                    .put("to_id", req.fromId)
                                    .put("accepted", false)
                                    .put("reason", "Declined on Android")
                                    .toString()
                            )
                        }
                    }
                ) {
                    Text("Decline", color = IntekRed, fontWeight = FontWeight.SemiBold)
                }
            }
        )
    }

    if (activeSessionPeer != null && (!isHostingSession || !minimizeShareCard)) {
        val peer = activeSessionPeer!!
        RemoteSessionOverlay(
            myDeviceId = myDeviceId,
            serverAddr = serverAddr.trim(),
            targetId = peer,
            isHosting = isHostingSession,
            viewerBitmap = incomingViewerFrame,
            onSendControl = { payloadJson ->
                val sender = relaySender
                appScope.launch(Dispatchers.IO) {
                    sender?.invoke(
                        JSONObject()
                            .put("type", "RelayData")
                            .put("from_id", myDeviceId)
                            .put("to_id", peer)
                            .put("ciphertext_hex", payloadJson)
                            .toString()
                    )
                }
            },
            onMinimize = if (isHostingSession) { { minimizeShareCard = true } } else null,
            onClose = {
                val sender = relaySender
                activeSessionPeer = null
                minimizeShareCard = false
                incomingViewerFrame = null
                context.startService(
                    Intent(context, ScreenShareService::class.java).apply {
                        action = ScreenShareService.ACTION_STOP
                    }
                )
                appScope.launch(Dispatchers.IO) {
                    sender?.invoke(
                        JSONObject()
                            .put("type", "SessionEnd")
                            .put("from_id", myDeviceId)
                            .put("to_id", peer)
                            .toString()
                    )
                }
            }
        )
    }
    }
    }
}

@Composable
private fun AppHeader(
    latestVersion: String?,
    latestUrl: String,
    isLightTheme: Boolean,
    onToggleTheme: () -> Unit
) {
    val context = LocalContext.current
    val pal = LocalIntekPalette.current
    Column {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Image(
                    painter = painterResource(id = R.drawable.ic_intekdesk),
                    contentDescription = "IntekDesk",
                    modifier = Modifier
                        .size(42.dp)
                        .clip(RoundedCornerShape(10.dp))
                )
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                    Text(
                        text = buildAnnotatedString {
                            withStyle(SpanStyle(color = pal.textPrimary)) { append("Intek") }
                            withStyle(SpanStyle(color = pal.accent)) { append("Desk") }
                        },
                        fontSize = 21.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                    Text(
                        text = "Screen Share & Control",
                        color = pal.textSecondary,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium,
                        maxLines = 1
                    )
                }
            }

            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(50))
                        .background(pal.card)
                        .border(1.dp, pal.border, RoundedCornerShape(50))
                        .clickable { onToggleTheme() }
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = if (isLightTheme) Icons.Rounded.DarkMode else Icons.Rounded.LightMode,
                        contentDescription = "Switch Theme",
                        tint = if (isLightTheme) pal.textPrimary else Color(0xFFFCD34D),
                        modifier = Modifier.size(13.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = if (isLightTheme) "Dark" else "Light",
                        color = pal.textPrimary,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }

                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(50))
                        .background(pal.green.copy(alpha = 0.12f))
                        .border(1.dp, pal.green.copy(alpha = 0.3f), RoundedCornerShape(50))
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.Rounded.Lock, contentDescription = null, tint = pal.green, modifier = Modifier.size(12.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Private", color = pal.green, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }

        if (latestVersion != null) {
            var downloading by remember { mutableStateOf(false) }
            var progress by remember { mutableFloatStateOf(0f) }
            var updateMsg by remember { mutableStateOf("Update ready: v$latestVersion") }
            val scope = rememberCoroutineScope()

            Spacer(modifier = Modifier.height(12.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(pal.accent.copy(alpha = if (pal.isLight) 0.09f else 0.16f))
                    .border(1.dp, pal.accent.copy(alpha = 0.35f), RoundedCornerShape(14.dp))
                    .clickable(enabled = !downloading) {
                        downloading = true
                        updateMsg = "Downloading v$latestVersion..."
                        scope.launch {
                            downloadAndInstallApk(
                                context = context,
                                apkUrl = latestUrl,
                                onProgress = { pct, mbText ->
                                    progress = pct
                                    updateMsg = "Downloading v$latestVersion · $mbText"
                                },
                                onError = { err ->
                                    downloading = false
                                    updateMsg = "Update failed: $err"
                                }
                            )
                        }
                    }
                    .padding(horizontal = 14.dp, vertical = 10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = updateMsg,
                        color = pal.textPrimary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (downloading) "${(progress * 100).toInt()}%" else "Update Now",
                        color = pal.accent,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
                if (downloading) {
                    Spacer(modifier = Modifier.height(8.dp))
                    LinearProgressIndicator(
                        progress = { progress },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(5.dp)
                            .clip(RoundedCornerShape(50)),
                        color = pal.accent,
                        trackColor = pal.border
                    )
                }
            }
        }
    }
}

@Composable
private fun DevicesTab(
    myDeviceId: String,
    myDeviceName: String,
    onNameChange: (String) -> Unit,
    onRotateId: () -> Unit,
    serverAddr: String,
    onServerChange: (String) -> Unit,
    targetId: String,
    onTargetChange: (String) -> Unit,
    statusText: String,
    statusColor: Color,
    isBusy: Boolean,
    onStatusUpdate: (String, Color, Boolean) -> Unit,
    onLaunchStream: (String) -> Unit
) {
    val context = LocalContext.current
    val pal = LocalIntekPalette.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    var copied by remember { mutableStateOf(false) }
    var copiedLink by remember { mutableStateOf(false) }
    var editingName by remember { mutableStateOf(false) }
    var showServerSettings by remember { mutableStateOf(false) }
    var touchControlEnabled by remember { mutableStateOf(IntekDeskAccessibilityService.instance != null) }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                touchControlEnabled = IntekDeskAccessibilityService.instance != null
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    // Local Device ID Card
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, pal.border, RoundedCornerShape(20.dp)),
        shape = RoundedCornerShape(20.dp),
        color = pal.card,
        shadowElevation = if (pal.isLight) 4.dp else 0.dp
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = "SHARE THIS SCREEN",
                    color = pal.accent,
                    fontSize = 11.sp,
                    letterSpacing = 1.2.sp,
                    fontWeight = FontWeight.Bold
                )
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(pal.cardAlt)
                        .border(1.dp, pal.border, RoundedCornerShape(8.dp))
                        .clickable { onRotateId() }
                        .padding(horizontal = 10.dp, vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Refresh,
                        contentDescription = "New Device ID",
                        tint = pal.textPrimary,
                        modifier = Modifier.size(13.dp)
                    )
                    Spacer(modifier = Modifier.width(5.dp))
                    Text(
                        text = "New ID",
                        color = pal.textPrimary,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1
                    )
                }
            }
            Spacer(modifier = Modifier.height(10.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = myDeviceId.replace("-", " "),
                    color = pal.textPrimary,
                    fontSize = 26.sp,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.ExtraBold,
                    maxLines = 1,
                    modifier = Modifier.weight(1f)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(pal.accent.copy(alpha = 0.12f))
                            .clickable {
                                val cb = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                cb.setPrimaryClip(ClipData.newPlainText("IntekDesk ID", myDeviceId))
                                copied = true
                                copiedLink = false
                            }
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = if (copied) Icons.Rounded.Check else Icons.Rounded.ContentCopy,
                            contentDescription = "Copy ID",
                            tint = if (copied) pal.green else pal.accent,
                            modifier = Modifier.size(15.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = if (copied) "Copied" else "Copy",
                            color = if (copied) pal.green else pal.accent,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(pal.cardAlt)
                            .border(1.dp, pal.border, RoundedCornerShape(10.dp))
                            .clickable {
                                val cleanId = myDeviceId.replace("-", "").replace(" ", "")
                                val url = "https://intekdesk.vercel.app/?connect=$cleanId"
                                val cb = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                cb.setPrimaryClip(ClipData.newPlainText("IntekDesk Link", url))
                                copiedLink = true
                                copied = false
                            }
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = if (copiedLink) Icons.Rounded.Check else Icons.Rounded.Link,
                            contentDescription = "Copy Link",
                            tint = if (copiedLink) pal.green else pal.accent,
                            modifier = Modifier.size(15.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = if (copiedLink) "Copied" else "Link",
                            color = pal.textPrimary,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }
            Spacer(modifier = Modifier.height(10.dp))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(pal.cardAlt)
                    .border(1.dp, pal.border, RoundedCornerShape(10.dp))
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    Icon(
                        imageVector = Icons.Rounded.Person,
                        contentDescription = null,
                        tint = pal.accent,
                        modifier = Modifier.size(15.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    if (editingName) {
                        OutlinedTextField(
                            value = myDeviceName,
                            onValueChange = onNameChange,
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = pal.accent,
                                unfocusedBorderColor = pal.border,
                                focusedTextColor = pal.textPrimary,
                                unfocusedTextColor = pal.textPrimary,
                            )
                        )
                    } else {
                        Text(
                            text = myDeviceName,
                            color = pal.textPrimary,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = if (editingName) "Save" else "Edit Name",
                    color = pal.accent,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.clickable { editingName = !editingName }
                )
            }
        }
    }

    Spacer(modifier = Modifier.height(12.dp))

    if (!touchControlEnabled) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, pal.accent.copy(alpha = 0.35f), RoundedCornerShape(16.dp)),
            shape = RoundedCornerShape(16.dp),
            color = pal.card
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Allow Remote Touch Control",
                        color = pal.textPrimary,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Enable IntekDesk once so your PC can tap & swipe.",
                        color = pal.textSecondary,
                        fontSize = 11.sp
                    )
                }
                Spacer(modifier = Modifier.width(10.dp))
                Button(
                    onClick = {
                        context.startActivity(
                            Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
                                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        )
                    },
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = pal.accent)
                ) {
                    Text("Allow", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
        Spacer(modifier = Modifier.height(12.dp))
    }

    // Connect Card
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, pal.border, RoundedCornerShape(20.dp)),
        shape = RoundedCornerShape(20.dp),
        color = pal.card,
        shadowElevation = if (pal.isLight) 4.dp else 0.dp
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("Connect to a Device", color = pal.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                Text(
                    text = if (showServerSettings) "Hide Settings" else "Settings",
                    color = pal.accent,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.clickable { showServerSettings = !showServerSettings }
                )
            }
            Spacer(modifier = Modifier.height(12.dp))

            if (showServerSettings) {
                OutlinedTextField(
                    value = serverAddr,
                    onValueChange = onServerChange,
                    label = { Text("Server Address") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = pal.accent,
                        unfocusedBorderColor = pal.border,
                        focusedTextColor = pal.textPrimary,
                        unfocusedTextColor = pal.textPrimary,
                    )
                )
                Spacer(modifier = Modifier.height(10.dp))
            }

            OutlinedTextField(
                value = targetId,
                onValueChange = { raw ->
                    val digits = raw.filter { it.isDigit() }.take(9)
                    onTargetChange(digits.chunked(3).joinToString(" "))
                },
                label = { Text("Friend's 9-digit ID") },
                placeholder = { Text("e.g. 814 209 663") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = pal.accent,
                    unfocusedBorderColor = pal.border,
                    focusedTextColor = pal.textPrimary,
                    unfocusedTextColor = pal.textPrimary,
                )
            )

            Spacer(modifier = Modifier.height(14.dp))

            Button(
                enabled = !isBusy,
                onClick = {
                    if (targetId.isNotBlank()) {
                        onLaunchStream(targetId)
                    } else {
                        onStatusUpdate("Checking connection…", pal.accent, true)
                        scope.launch {
                            val res = testRelayConnection(serverAddr.trim(), myDeviceId, targetId.trim())
                            onStatusUpdate(res.first, if (res.second) pal.green else pal.red, false)
                        }
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(containerColor = pal.accent)
            ) {
                Text(
                    text = when {
                        isBusy -> "Waiting for Allow…"
                        targetId.isNotBlank() -> "Connect Now"
                        else -> "Check Connection"
                    },
                    color = Color.White,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 15.sp
                )
            }

            Spacer(modifier = Modifier.height(10.dp))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center,
                modifier = Modifier.fillMaxWidth()
            ) {
                Box(
                    modifier = Modifier
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(statusColor)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = statusText,
                    color = statusColor,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }

    Spacer(modifier = Modifier.height(18.dp))
    Text("Saved Devices", color = pal.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.Bold)
    Spacer(modifier = Modifier.height(10.dp))

    SAMPLE_PEERS.forEach { peer ->
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(bottom = 10.dp)
                .border(1.dp, pal.border, RoundedCornerShape(14.dp))
                .clickable { onTargetChange(peer.id) },
            shape = RoundedCornerShape(14.dp),
            color = pal.card
        ) {
            Row(
                modifier = Modifier.padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column {
                    Text(peer.name, color = pal.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                    Text("${peer.os} · ${peer.id}", color = pal.textSecondary, fontSize = 12.sp, fontFamily = FontFamily.Monospace)
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text(peer.latency, color = pal.green, fontSize = 12.sp, fontFamily = FontFamily.Monospace)
                    Text(peer.mode, color = pal.accent, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                }
            }
        }
    }

    Spacer(modifier = Modifier.height(10.dp))
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, pal.border, RoundedCornerShape(18.dp)),
        shape = RoundedCornerShape(18.dp),
        color = pal.card
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(pal.cardAlt)
                    .clickable {
                        context.startActivity(
                            Intent(Intent.ACTION_VIEW, Uri.parse("https://intekdesk.vercel.app/"))
                        )
                    }
                    .padding(10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(pal.accent.copy(alpha = 0.12f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Rounded.Language, contentDescription = null, tint = pal.accent, modifier = Modifier.size(18.dp))
                }
                Spacer(modifier = Modifier.width(10.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text("IntekDesk Website", color = pal.textPrimary, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    Text("Downloads, guides & updates", color = pal.textSecondary, fontSize = 11.sp)
                }
                Icon(Icons.Rounded.OpenInNew, contentDescription = null, tint = pal.textSecondary, modifier = Modifier.size(16.dp))
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(pal.cardAlt)
                    .clickable {
                        context.startActivity(
                            Intent(Intent.ACTION_VIEW, Uri.parse("https://intek-ct-technology.vercel.app/"))
                        )
                    }
                    .padding(10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(pal.accent.copy(alpha = 0.12f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Rounded.AutoAwesome, contentDescription = null, tint = pal.accent, modifier = Modifier.size(18.dp))
                }
                Spacer(modifier = Modifier.width(10.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text("Explore More Tools", color = pal.textPrimary, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    Text("Helpful apps by IntekCT", color = pal.accent, fontSize = 11.sp)
                }
                Icon(Icons.Rounded.OpenInNew, contentDescription = null, tint = pal.accent, modifier = Modifier.size(16.dp))
            }
        }
    }
}

@Composable
private fun ControlTab() {
    val context = LocalContext.current
    val pal = LocalIntekPalette.current
    val accessibilityEnabled = IntekDeskAccessibilityService.instance != null
    var allowInput by remember { mutableStateOf(true) }
    var allowAudio by remember { mutableStateOf(true) }
    var privacyCurtain by remember { mutableStateOf(false) }
    var gamingPad by remember { mutableStateOf(false) }

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, pal.border, RoundedCornerShape(16.dp)),
        shape = RoundedCornerShape(16.dp),
        color = pal.card
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Text("Phone Remote Control", color = pal.textPrimary, fontSize = 16.sp, fontWeight = FontWeight.Bold)
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "Allow your PC or another device to control this phone wirelessly.",
                color = pal.textSecondary,
                fontSize = 12.sp
            )
            Spacer(modifier = Modifier.height(14.dp))
            Button(
                onClick = { context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) },
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (accessibilityEnabled) pal.green.copy(alpha = 0.16f) else pal.accent
                )
            ) {
                Text(
                    text = if (accessibilityEnabled) "Touch Control Active ✓" else "Allow Touch Control",
                    color = if (accessibilityEnabled) pal.green else Color.White,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }
    }

    Spacer(modifier = Modifier.height(14.dp))

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, pal.border, RoundedCornerShape(16.dp)),
        shape = RoundedCornerShape(16.dp),
        color = pal.card
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Text("Session Permissions", color = pal.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.Bold)
            Spacer(modifier = Modifier.height(8.dp))
            PermissionToggleRow("Allow Touch & Keyboard", allowInput) { allowInput = it }
            PermissionToggleRow("Stream Device Audio", allowAudio) { allowAudio = it }
            PermissionToggleRow("Hide Screen (Privacy)", privacyCurtain) { privacyCurtain = it }
            PermissionToggleRow("On-Screen Gamepad", gamingPad) { gamingPad = it }
        }
    }
}

@Composable
private fun PermissionToggleRow(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    val pal = LocalIntekPalette.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(label, color = pal.textPrimary, fontSize = 13.sp)
        Switch(
            checked = checked,
            onCheckedChange = onChange,
            colors = SwitchDefaults.colors(checkedThumbColor = Color.White, checkedTrackColor = pal.accent)
        )
    }
}

@Composable
private fun SecurityTab(
    installedVersion: String,
    latestVersion: String?,
    latestUrl: String,
    onCheckUpdate: suspend () -> String
) {
    val context = LocalContext.current
    val pal = LocalIntekPalette.current
    val scope = rememberCoroutineScope()
    var checkMsg by remember { mutableStateOf<String?>(null) }
    var checking by remember { mutableStateOf(false) }
    var downloading by remember { mutableStateOf(false) }
    var dlProgress by remember { mutableFloatStateOf(0f) }
    var dlLabel by remember { mutableStateOf("") }
    val items = listOf(
        "Encryption" to "Private End-to-End Encrypted",
        "Device Verification" to "6-Digit Security Code",
        "Privacy" to "No screen data stored on servers"
    )

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, pal.border, RoundedCornerShape(16.dp)),
        shape = RoundedCornerShape(16.dp),
        color = pal.card
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Text("Privacy & Security", color = pal.textPrimary, fontSize = 16.sp, fontWeight = FontWeight.Bold)
            Spacer(modifier = Modifier.height(12.dp))
            items.forEach { (k, v) ->
                Column(modifier = Modifier.padding(vertical = 6.dp)) {
                    Text(k.uppercase(), color = pal.textSecondary, fontSize = 10.sp, letterSpacing = 1.1.sp)
                    Text(v, color = pal.green, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                }
            }
        }
    }

    Spacer(modifier = Modifier.height(14.dp))

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, pal.border, RoundedCornerShape(16.dp)),
        shape = RoundedCornerShape(16.dp),
        color = pal.card
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("App Version", color = pal.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                    Text(
                        text = checkMsg
                            ?: if (latestVersion != null) "v$installedVersion · Update v$latestVersion ready"
                            else "v$installedVersion · Up to date",
                        color = if (latestVersion != null) pal.accent else pal.textSecondary,
                        fontSize = 12.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Spacer(modifier = Modifier.width(8.dp))
                Button(
                    enabled = !checking && !downloading,
                    onClick = {
                        if (latestVersion != null) {
                            downloading = true
                            dlProgress = 0f
                            dlLabel = "Starting download..."
                            scope.launch {
                                downloadAndInstallApk(
                                    context = context,
                                    apkUrl = latestUrl,
                                    onProgress = { p, msg ->
                                        dlProgress = p
                                        dlLabel = msg
                                    },
                                    onError = { err ->
                                        downloading = false
                                        checkMsg = err
                                    }
                                )
                            }
                        } else {
                            checking = true
                            scope.launch {
                                checkMsg = onCheckUpdate()
                                checking = false
                            }
                        }
                    },
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = pal.accent)
                ) {
                    Text(
                        text = when {
                            downloading -> "Updating…"
                            checking -> "Checking…"
                            latestVersion != null -> "Update Now"
                            else -> "Check Updates"
                        },
                        color = Color.White,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
            if (downloading) {
                Spacer(modifier = Modifier.height(10.dp))
                LinearProgressIndicator(
                    progress = { dlProgress },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(6.dp)
                        .clip(RoundedCornerShape(4.dp)),
                    color = pal.accent,
                    trackColor = pal.border
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(dlLabel, color = pal.textSecondary, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}

private fun isNewerVersion(latest: String, current: String): Boolean {
    fun parse(v: String) = v.removePrefix("v").substringBefore("-").split(".").map { it.toIntOrNull() ?: 0 }
    val a = parse(latest)
    val b = parse(current)
    val len = maxOf(a.size, b.size)
    for (i in 0 until len) {
        val diff = a.getOrElse(i) { 0 } - b.getOrElse(i) { 0 }
        if (diff != 0) return diff > 0
    }
    return false
}

private suspend fun fetchLatestVersion(): Pair<String, String>? = withContext(Dispatchers.IO) {
    var publishedLatest: Pair<String, String>? = null
    try {
        val relConn = (URL("https://api.github.com/repos/Intekhab-Ansari/intekdesk/releases/latest").openConnection() as HttpURLConnection).apply {
            connectTimeout = 4000
            readTimeout = 4000
            setRequestProperty("Accept", "application/vnd.github+json")
        }
        if (relConn.responseCode == 200) {
            val body = relConn.inputStream.bufferedReader().use { it.readText() }
            val rel = JSONObject(body)
            val draft = rel.optBoolean("draft", false)
            val ver = rel.optString("tag_name", "").removePrefix("v").removePrefix("V").trim()
            val assets = rel.optJSONArray("assets")
            var apkUrl = ""
            if (assets != null) {
                for (i in 0 until assets.length()) {
                    val a = assets.optJSONObject(i) ?: continue
                    val name = a.optString("name", "")
                    if (name.endsWith(".apk", ignoreCase = true)) {
                        apkUrl = a.optString("browser_download_url", "")
                        break
                    }
                }
            }
            if (!draft && ver.isNotEmpty() && apkUrl.isNotEmpty()) {
                publishedLatest = ver to apkUrl
            }
        }
    } catch (_: Exception) {
        // ignore GitHub API failure
    }

    var best: Pair<String, String>? = publishedLatest
    val manifestUrls = listOf(
        "https://raw.githubusercontent.com/Intekhab-Ansari/intekdesk/main/website/public/version.json?t=${System.currentTimeMillis()}",
        "https://intekdesk.vercel.app/version.json?t=${System.currentTimeMillis()}"
    )
    for (mUrl in manifestUrls) {
        try {
            val conn = (URL(mUrl).openConnection() as HttpURLConnection).apply {
                connectTimeout = 3500
                readTimeout = 3500
            }
            if (conn.responseCode == 200) {
                val body = conn.inputStream.bufferedReader().use { it.readText() }
                val json = JSONObject(body)
                val version = json.optString("version", "").trim()
                val url = json.optJSONObject("platforms")?.optString("android")
                    ?: json.optString("downloadUrl", "")
                if (version.isNotEmpty() && url.isNotEmpty()) {
                    if (publishedLatest != null && isNewerVersion(version, publishedLatest.first)) {
                        continue
                    }
                    if (best == null || isNewerVersion(version, best.first)) {
                        best = version to url
                    }
                }
            }
        } catch (_: Exception) {
            // ignore individual manifest failure
        }
    }
    best
}

private suspend fun testRelayConnection(
    serverAddr: String,
    myId: String,
    lookupId: String
): Pair<String, Boolean> = withContext(Dispatchers.IO) {
    try {
        val trimmed = serverAddr.trim()
        if (trimmed.startsWith("wss://") || trimmed.startsWith("ws://")) {
            val httpUrl = trimmed
                .replaceFirst("wss://", "https://")
                .replaceFirst("ws://", "http://")
                .trimEnd('/') + "/"
            val conn = (URL(httpUrl).openConnection() as HttpURLConnection).apply {
                connectTimeout = 4000
                readTimeout = 4000
            }
            val code = conn.responseCode
            if (code in 200..299) {
                return@withContext "Online · Ready to Connect" to true
            }
            return@withContext "Offline · Check Internet" to false
        }

        val parts = trimmed.split(":")
        val host = parts.getOrNull(0)?.ifBlank { return@withContext "Invalid server host" to false }
            ?: return@withContext "Invalid server host" to false
        val port = parts.getOrNull(1)?.toIntOrNull() ?: 21116

        Socket().use { socket ->
            socket.connect(InetSocketAddress(host, port), 3500)
            socket.soTimeout = 3500
            val writer = PrintWriter(socket.getOutputStream(), true)
            val reader = BufferedReader(InputStreamReader(socket.getInputStream()))

            val reg = JSONObject()
                .put("type", "Register")
                .put("device_id", myId)
                .put("pubkey_hex", "android_client")
            writer.println(reg.toString())

            if (lookupId.isNotEmpty()) {
                val lookup = JSONObject()
                    .put("type", "Lookup")
                    .put("target_id", lookupId)
                writer.println(lookup.toString())
                val respLine = reader.readLine()
                if (respLine != null) {
                    val obj = JSONObject(respLine)
                    val online = obj.optBoolean("online", false)
                    return@withContext if (online) {
                        "Registered · Peer $lookupId ONLINE" to true
                    } else {
                        "Registered · Peer $lookupId offline" to true
                    }
                }
            }

            "Registered on $host:$port" to true
        }
    } catch (e: Exception) {
        "Relay error: ${e.message ?: "unreachable"}" to false
    }
}

private suspend fun downloadAndInstallApk(
    context: Context,
    apkUrl: String,
    onProgress: (Float, String) -> Unit,
    onError: (String) -> Unit
) = withContext(Dispatchers.IO) {
    try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.packageManager.canRequestPackageInstalls()) {
            withContext(Dispatchers.Main) {
                onError("Permission needed: Enable 'Allow from this source' for IntekDesk, then tap Update Now again.")
                val permIntent = Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:${context.packageName}")
                ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(permIntent)
            }
            return@withContext
        }

        val dlClient = OkHttpClient.Builder()
            .followRedirects(true)
            .followSslRedirects(true)
            .connectTimeout(10, TimeUnit.SECONDS)
            .readTimeout(60, TimeUnit.SECONDS)
            .build()
        val req = Request.Builder()
            .url(apkUrl)
            .header("Accept-Encoding", "identity")
            .build()
        dlClient.newCall(req).execute().use { resp ->
            val code = resp.code
            if (code != 200) {
                withContext(Dispatchers.Main) {
                    onError("Download failed (HTTP $code). Release APK may still be building — retry in 1 minute.")
                }
                return@withContext
            }

            val body = resp.body ?: run {
                withContext(Dispatchers.Main) {
                    onError("Empty response body from server.")
                }
                return@withContext
            }

            val total = body.contentLength().coerceAtLeast(1L)
            val outFile = File(context.cacheDir, "intekdesk-update.apk")

            var downloaded = 0L
            body.byteStream().buffered(128 * 1024).use { input ->
                FileOutputStream(outFile).buffered(128 * 1024).use { output ->
                    val buf = ByteArray(128 * 1024)
                    var lastReport = 0L
                    while (true) {
                        val read = input.read(buf)
                        if (read <= 0) break
                        output.write(buf, 0, read)
                        downloaded += read
                        val now = System.currentTimeMillis()
                        if (now - lastReport > 150) {
                            lastReport = now
                            val pct = (downloaded.toFloat() / total.toFloat()).coerceIn(0f, 1f)
                            val mbDone = "%.1f".format(downloaded / (1024.0 * 1024.0))
                            val mbTotal = "%.1f".format(total / (1024.0 * 1024.0))
                            withContext(Dispatchers.Main) {
                                onProgress(pct, "$mbDone / $mbTotal MB")
                            }
                        }
                    }
                }
            }

            if (downloaded < 500_000L) {
                outFile.delete()
                withContext(Dispatchers.Main) {
                    onError("Downloaded file was incomplete ($downloaded bytes). Check internet and retry.")
                }
                return@withContext
            }

            withContext(Dispatchers.Main) {
                onProgress(0.95f, "Installing update...")
            }

            val pkgInstaller = context.packageManager.packageInstaller
            val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
            val sessionId = pkgInstaller.createSession(params)
            val actionName = "${context.packageName}.INSTALL_STATUS_${System.currentTimeMillis()}"

            val receiver = object : BroadcastReceiver() {
                override fun onReceive(ctx: Context, intent: Intent) {
                    val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, -999)
                    if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                        val confirmIntent: Intent? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
                        } else {
                            @Suppress("DEPRECATION")
                            intent.getParcelableExtra(Intent.EXTRA_INTENT)
                        }
                        if (confirmIntent != null) {
                            confirmIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            ctx.startActivity(confirmIntent)
                        }
                        return
                    }

                    try {
                        context.applicationContext.unregisterReceiver(this)
                    } catch (_: Exception) {
                    }

                    when (status) {
                        PackageInstaller.STATUS_SUCCESS -> {
                            onProgress(1f, "Installed! Reopen IntekDesk if it doesn't restart.")
                        }
                        PackageInstaller.STATUS_FAILURE_CONFLICT -> {
                            onError("Update blocked: Older version has a different signature. Uninstall IntekDesk once, then install v0.2.13+ (future updates will work in 1 tap).")
                        }
                        PackageInstaller.STATUS_FAILURE_STORAGE -> {
                            onError("Not enough storage space on your phone. Free up ~50 MB and try again.")
                        }
                        PackageInstaller.STATUS_FAILURE_ABORTED -> {
                            onError("Installation was cancelled.")
                        }
                        PackageInstaller.STATUS_FAILURE_BLOCKED -> {
                            onError("Blocked by phone security. Enable 'Allow from this source' for IntekDesk and retry.")
                        }
                        PackageInstaller.STATUS_FAILURE_INVALID -> {
                            onError("Downloaded update file was invalid. Tap Update Now to try again.")
                        }
                        else -> {
                            val rawMsg = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: "Unknown error"
                            onError("Installation failed: $rawMsg")
                        }
                    }
                }
            }

            val filter = IntentFilter(actionName)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                context.applicationContext.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
            } else {
                @Suppress("DEPRECATION")
                context.applicationContext.registerReceiver(receiver, filter)
            }

            pkgInstaller.openSession(sessionId).use { session ->
                session.openWrite("intekdesk-update.apk", 0, downloaded).use { out ->
                    outFile.inputStream().buffered(128 * 1024).use { input ->
                        input.copyTo(out, 128 * 1024)
                    }
                    session.fsync(out)
                }
                val callbackIntent = Intent(actionName).setPackage(context.packageName)
                val piFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
                } else {
                    PendingIntent.FLAG_UPDATE_CURRENT
                }
                val statusPending = PendingIntent.getBroadcast(context, sessionId, callbackIntent, piFlags)
                session.commit(statusPending.intentSender)
            }
        }
    } catch (e: Exception) {
        withContext(Dispatchers.Main) {
            onError("Update failed: ${e.message ?: "Network or storage error"}. Check connection and retry.")
        }
    }
}
