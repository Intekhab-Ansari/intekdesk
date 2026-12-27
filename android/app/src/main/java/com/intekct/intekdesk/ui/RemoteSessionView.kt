package com.intekct.intekdesk.ui

import android.content.Intent
import android.graphics.Bitmap
import android.provider.Settings
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.font.FontFamily
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.intekct.intekdesk.bridge.NativeCore
import com.intekct.intekdesk.service.IntekDeskAccessibilityService
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.PrintWriter
import java.net.InetSocketAddress
import java.net.Socket
import java.nio.ByteBuffer
import java.nio.ByteOrder

private val NavyBg = Color(0xFF050E1E)
private val PillBg = Color(0xE60A1428)
private val RoyalBlue = Color(0xFF0A7AFF)
private val Emerald = Color(0xFF34D399)
private val SlateText = Color(0xFF94A3B8)

private fun ByteArray.toHex(): String = joinToString("") { "%02x".format(it) }

private fun String.fromHex(): ByteArray {
    val len = length / 2
    return ByteArray(len) { i -> substring(i * 2, i * 2 + 2).toInt(16).toByte() }
}

@Composable
fun RemoteSessionOverlay(
    myDeviceId: String,
    serverAddr: String,
    targetId: String,
    isHosting: Boolean = false,
    viewerBitmap: Bitmap? = null,
    onSendControl: ((String) -> Unit)? = null,
    onMinimize: (() -> Unit)? = null,
    onClose: () -> Unit
) {
    val context = LocalContext.current
    if (!isHosting && onSendControl != null) {
        var viewSize by remember { mutableStateOf(IntSize(1, 1)) }
        var dragStart by remember { mutableStateOf<Pair<Float, Float>?>(null) }
        var dragEnd by remember { mutableStateOf<Pair<Float, Float>?>(null) }

        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(NavyBg)
        ) {
            if (viewerBitmap != null) {
                Image(
                    bitmap = viewerBitmap.asImageBitmap(),
                    contentDescription = "Remote screen",
                    contentScale = ContentScale.Fit,
                    modifier = Modifier
                        .fillMaxSize()
                        .onSizeChanged { viewSize = it }
                        .pointerInput(Unit) {
                            detectTapGestures { offset ->
                                val nx = (offset.x / viewSize.width.coerceAtLeast(1)).coerceIn(0f, 1f)
                                val ny = (offset.y / viewSize.height.coerceAtLeast(1)).coerceIn(0f, 1f)
                                onSendControl(
                                    JSONObject()
                                        .put("kind", "tap")
                                        .put("nx", nx.toDouble())
                                        .put("ny", ny.toDouble())
                                        .toString()
                                )
                            }
                        }
                        .pointerInput(Unit) {
                            detectDragGestures(
                                onDragStart = { offset ->
                                    dragStart = offset.x to offset.y
                                    dragEnd = offset.x to offset.y
                                },
                                onDrag = { change, _ ->
                                    change.consume()
                                    dragEnd = change.position.x to change.position.y
                                },
                                onDragEnd = {
                                    val s = dragStart
                                    val e = dragEnd
                                    dragStart = null
                                    dragEnd = null
                                    if (s != null && e != null) {
                                        val w = viewSize.width.coerceAtLeast(1).toFloat()
                                        val h = viewSize.height.coerceAtLeast(1).toFloat()
                                        onSendControl(
                                            JSONObject()
                                                .put("kind", "swipe")
                                                .put("nx1", (s.first / w).coerceIn(0f, 1f).toDouble())
                                                .put("ny1", (s.second / h).coerceIn(0f, 1f).toDouble())
                                                .put("nx2", (e.first / w).coerceIn(0f, 1f).toDouble())
                                                .put("ny2", (e.second / h).coerceIn(0f, 1f).toDouble())
                                                .toString()
                                        )
                                    }
                                }
                            )
                        }
                )
            } else {
                Column(
                    modifier = Modifier.align(Alignment.Center),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Icon(Icons.Rounded.Lock, contentDescription = null, tint = RoyalBlue, modifier = Modifier.size(36.dp))
                    Spacer(modifier = Modifier.height(10.dp))
                    Text("Connected to $targetId", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text("Waiting for remote screen stream…", color = SlateText, fontSize = 12.sp)
                }
            }

            Row(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(top = 36.dp, start = 12.dp, end = 12.dp)
                    .clip(RoundedCornerShape(50))
                    .background(PillBg)
                    .border(1.dp, Color.White.copy(alpha = 0.14f), RoundedCornerShape(50))
                    .padding(horizontal = 12.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(Emerald))
                Text(targetId, color = Color.White, fontSize = 11.sp, fontFamily = FontFamily.Monospace)
                Button(
                    onClick = {
                        onSendControl(JSONObject().put("kind", "action").put("action", "BACK").toString())
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color.White.copy(alpha = 0.1f))
                ) { Text("Back", color = Color.White, fontSize = 10.sp) }
                Button(
                    onClick = {
                        onSendControl(JSONObject().put("kind", "action").put("action", "HOME").toString())
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color.White.copy(alpha = 0.1f))
                ) { Text("Home", color = Color.White, fontSize = 10.sp) }
                IconButton(onClick = onClose, modifier = Modifier.size(28.dp)) {
                    Icon(Icons.Rounded.Close, contentDescription = "End", tint = Color(0xFFF87171), modifier = Modifier.size(16.dp))
                }
            }
        }
        return
    }
    if (isHosting) {
        val lifecycleOwner = LocalLifecycleOwner.current
        var touchEnabled by remember { mutableStateOf(IntekDeskAccessibilityService.instance != null) }
        DisposableEffect(lifecycleOwner) {
            val observer = LifecycleEventObserver { _, event ->
                if (event == Lifecycle.Event.ON_RESUME) {
                    touchEnabled = IntekDeskAccessibilityService.instance != null
                }
            }
            lifecycleOwner.lifecycle.addObserver(observer)
            onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
        }
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(NavyBg)
                .padding(24.dp),
            contentAlignment = Alignment.Center
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(24.dp))
                    .background(PillBg)
                    .border(1.dp, Emerald.copy(alpha = 0.4f), RoundedCornerShape(24.dp))
                    .padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Box(
                    modifier = Modifier
                        .size(56.dp)
                        .clip(CircleShape)
                        .background(Emerald.copy(alpha = 0.16f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Rounded.Lock, contentDescription = null, tint = Emerald, modifier = Modifier.size(28.dp))
                }
                Spacer(modifier = Modifier.height(16.dp))
                Text(
                    text = "Screen Sharing Active",
                    color = Color.White,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "Streaming live to Peer $targetId",
                    color = SlateText,
                    fontSize = 13.sp,
                    fontFamily = FontFamily.Monospace
                )
                Spacer(modifier = Modifier.height(18.dp))
                if (touchEnabled) {
                    Text(
                        text = "● Remote Touch Control Enabled",
                        color = Emerald,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                } else {
                    Button(
                        onClick = {
                            onClose()
                            context.startActivity(
                                Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
                                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            )
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = RoyalBlue),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Text("Stop & Allow Remote Touch", color = Color.White, fontSize = 12.sp)
                    }
                }
                Spacer(modifier = Modifier.height(20.dp))
                if (onMinimize != null) {
                    Button(
                        onClick = onMinimize,
                        colors = ButtonDefaults.buttonColors(containerColor = RoyalBlue),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Minimize to App", color = Color.White, fontWeight = FontWeight.SemiBold)
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                }
                Button(
                    onClick = onClose,
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444)),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Stop Sharing", color = Color.White, fontWeight = FontWeight.Bold)
                }
            }
        }
        return
    }
    val scope = rememberCoroutineScope()
    var statusLabel by remember { mutableStateOf("Handshaking Noise_XX...") }
    var sasCode by remember { mutableStateOf<String?>(null) }
    var frameBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var framesReceived by remember { mutableIntStateOf(0) }
    var viewSize by remember { mutableStateOf(IntSize(1, 1)) }
    var writerRef by remember { mutableStateOf<PrintWriter?>(null) }
    var sessionHandle by remember { mutableStateOf(0L) }

    DisposableEffect(Unit) {
        onDispose {
            if (sessionHandle != 0L) {
                NativeCore.nativeDestroySession(sessionHandle)
                sessionHandle = 0L
            }
        }
    }

    LaunchedEffect(targetId, serverAddr) {
        if (!NativeCore.isLoaded) {
            statusLabel = "Native Rust core missing"
            return@LaunchedEffect
        }
        val handle = NativeCore.nativeCreateSession()
        sessionHandle = handle
        if (handle == 0L) {
            statusLabel = "Failed to init Noise session"
            return@LaunchedEffect
        }

        withContext(Dispatchers.IO) {
            try {
                val parts = serverAddr.split(":")
                val host = parts[0]
                val port = parts.getOrNull(1)?.toIntOrNull() ?: 21116

                Socket().use { socket ->
                    socket.connect(InetSocketAddress(host, port), 4000)
                    val writer = PrintWriter(socket.getOutputStream(), true)
                    val reader = BufferedReader(InputStreamReader(socket.getInputStream()))
                    writerRef = writer

                    // 1. Register Android client
                    writer.println(
                        JSONObject()
                            .put("type", "Register")
                            .put("device_id", myDeviceId)
                            .put("pubkey_hex", "android_native")
                            .toString()
                    )

                    // 2. Start Noise_XX handshake (-> e)
                    val step1 = NativeCore.nativeHandshakeStep(handle, ByteArray(0)) ?: return@withContext
                    val msg1 = step1.copyOfRange(1, step1.size)
                    writer.println(
                        JSONObject()
                            .put("type", "RelayData")
                            .put("from_id", myDeviceId)
                            .put("to_id", targetId)
                            .put("ciphertext_hex", msg1.toHex())
                            .toString()
                    )

                    var handshakeDone = false
                    while (isActive) {
                        val line = reader.readLine() ?: break
                        val obj = JSONObject(line)
                        if (obj.optString("type") != "RelayData") continue
                        val payload = obj.optString("ciphertext_hex").fromHex()

                        if (!handshakeDone) {
                            val step = NativeCore.nativeHandshakeStep(handle, payload) ?: break
                            val done = step[0].toInt() == 1
                            if (done) {
                                val sas = String(step, 1, 6)
                                val reply = step.copyOfRange(7, step.size)
                                if (reply.isNotEmpty()) {
                                    writer.println(
                                        JSONObject()
                                            .put("type", "RelayData")
                                            .put("from_id", myDeviceId)
                                            .put("to_id", targetId)
                                            .put("ciphertext_hex", reply.toHex())
                                            .toString()
                                    )
                                }
                                handshakeDone = true
                                withContext(Dispatchers.Main) {
                                    sasCode = sas
                                    statusLabel = "E2EE Live"
                                }
                            }
                            continue
                        }

                        val rgbaPacket = NativeCore.nativeDecryptVideoChunk(handle, payload) ?: continue
                        if (rgbaPacket.size > 8) {
                            val hdr = ByteBuffer.wrap(rgbaPacket, 0, 8).order(ByteOrder.LITTLE_ENDIAN)
                            val w = hdr.int
                            val h = hdr.int
                            if (w > 0 && h > 0 && rgbaPacket.size >= 8 + w * h * 4) {
                                val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
                                bmp.copyPixelsFromBuffer(ByteBuffer.wrap(rgbaPacket, 8, w * h * 4))
                                withContext(Dispatchers.Main) {
                                    frameBitmap = bmp
                                    framesReceived += 1
                                }
                            }
                        }
                    }
                }
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    statusLabel = "Error: ${e.message ?: "disconnected"}"
                }
            }
        }
    }

    fun sendEncryptedWire(kind: Int, jsonBytes: ByteArray) {
        val w = writerRef ?: return
        val h = sessionHandle
        if (h == 0L) return
        scope.launch(Dispatchers.IO) {
            val ct = NativeCore.nativeEncryptWire(h, kind, jsonBytes) ?: return@launch
            w.println(
                JSONObject()
                    .put("type", "RelayData")
                    .put("from_id", myDeviceId)
                    .put("to_id", targetId)
                    .put("ciphertext_hex", ct.toHex())
                    .toString()
            )
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(NavyBg)
    ) {
        val bmp = frameBitmap
        if (bmp != null) {
            Image(
                bitmap = bmp.asImageBitmap(),
                contentDescription = "Remote PC Screen",
                contentScale = ContentScale.Fit,
                modifier = Modifier
                    .fillMaxSize()
                    .onSizeChanged { viewSize = it }
                    .pointerInput(targetId) {
                        detectTapGestures { offset ->
                            val nx = (offset.x / viewSize.width.coerceAtLeast(1)).coerceIn(0f, 1f)
                            val ny = (offset.y / viewSize.height.coerceAtLeast(1)).coerceIn(0f, 1f)
                            val down = """{"PointerDown":{"button":0,"x":$nx,"y":$ny}}""".toByteArray()
                            val up = """{"PointerUp":{"button":0,"x":$nx,"y":$ny}}""".toByteArray()
                            sendEncryptedWire(3, down)
                            sendEncryptedWire(3, up)
                        }
                    }
            )
        } else {
            Column(
                modifier = Modifier.align(Alignment.Center),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Icon(Icons.Rounded.Lock, contentDescription = null, tint = RoyalBlue, modifier = Modifier.size(44.dp))
                Spacer(modifier = Modifier.height(12.dp))
                Text(statusLabel, color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                Spacer(modifier = Modifier.height(4.dp))
                Text("Peer $targetId", color = SlateText, fontSize = 12.sp, fontFamily = FontFamily.Monospace)
            }
        }

        // Floating HUD Pill
        Row(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .padding(top = 20.dp, start = 14.dp, end = 14.dp)
                .clip(RoundedCornerShape(50))
                .background(PillBg)
                .border(1.dp, Color.White.copy(alpha = 0.14f), RoundedCornerShape(50))
                .padding(horizontal = 14.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(8.dp)
                    .clip(CircleShape)
                    .background(if (sasCode != null) Emerald else RoyalBlue)
            )
            Text(
                text = if (sasCode != null) "SAS $sasCode · ${framesReceived}f" else statusLabel,
                color = Color.White,
                fontSize = 11.sp,
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.SemiBold
            )
            Button(
                onClick = { sendEncryptedWire(4, "LOCK".toByteArray()) },
                colors = ButtonDefaults.buttonColors(containerColor = RoyalBlue.copy(alpha = 0.25f)),
                shape = RoundedCornerShape(50),
                modifier = Modifier.height(28.dp)
            ) {
                Text("Lock PC", color = Color.White, fontSize = 10.sp)
            }
            IconButton(onClick = onClose, modifier = Modifier.size(28.dp)) {
                Icon(Icons.Rounded.Close, contentDescription = "End Session", tint = Color(0xFFF87171))
            }
        }
    }
}
