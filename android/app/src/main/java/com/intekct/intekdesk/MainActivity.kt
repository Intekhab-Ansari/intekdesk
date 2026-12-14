package com.intekct.intekdesk

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.intekct.intekdesk.bridge.NativeCore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.PrintWriter
import java.net.InetSocketAddress
import java.net.Socket
import kotlin.random.Random

private val IntekNavy = Color(0xFF050E1E)
private val IntekSurface = Color(0xFF0B1628)
private val IntekBorder = Color(0xFF1E293B)
private val IntekRoyalBlue = Color(0xFF0A7AFF)
private val IntekSlate = Color(0xFF94A3B8)
private val IntekGreen = Color(0xFF34D399)
private val IntekRed = Color(0xFFF87171)

private val IntekColorScheme = darkColorScheme(
    primary = IntekRoyalBlue,
    background = IntekNavy,
    surface = IntekSurface,
    onPrimary = Color.White,
    onBackground = Color.White,
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = 0xFF050E1E.toInt()
        window.navigationBarColor = 0xFF050E1E.toInt()
        setContent {
            MaterialTheme(colorScheme = IntekColorScheme) {
                IntekDeskHome()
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
private fun IntekDeskHome() {
    val scope = rememberCoroutineScope()
    val myDeviceId = remember { generateLocalId() }
    var serverAddr by remember { mutableStateOf("127.0.0.1:21116") }
    var targetId by remember { mutableStateOf("") }
    var statusText by remember { mutableStateOf("Ready to connect") }
    var statusColor by remember { mutableStateOf(IntekSlate) }
    var isBusy by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(IntekNavy)
            .padding(horizontal = 24.dp, vertical = 32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Image(
            painter = painterResource(id = R.drawable.ic_intekdesk),
            contentDescription = "IntekDesk Icon",
            modifier = Modifier
                .size(84.dp)
                .clip(RoundedCornerShape(20.dp))
        )

        Spacer(modifier = Modifier.height(16.dp))

        Text(
            text = buildAnnotatedString {
                withStyle(SpanStyle(color = Color.White)) { append("Intek") }
                withStyle(SpanStyle(color = IntekRoyalBlue)) { append("Desk") }
            },
            fontSize = 34.sp,
            fontWeight = FontWeight.ExtraBold
        )

        Spacer(modifier = Modifier.height(6.dp))

        Text(
            text = if (NativeCore.isLoaded) {
                "End-to-end encrypted · Rust Core v${NativeCore.nativeCoreVersion()}"
            } else {
                "End-to-end encrypted · No time limits"
            },
            color = IntekSlate,
            fontSize = 13.sp,
            textAlign = TextAlign.Center
        )

        Spacer(modifier = Modifier.height(24.dp))

        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, IntekBorder, RoundedCornerShape(16.dp)),
            shape = RoundedCornerShape(16.dp),
            color = IntekSurface
        ) {
            Column(modifier = Modifier.padding(18.dp)) {
                Text(
                    text = "THIS DEVICE ID",
                    color = IntekSlate,
                    fontSize = 11.sp,
                    letterSpacing = 1.5.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = myDeviceId,
                    color = Color.White,
                    fontSize = 24.sp,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Bold
                )

                Spacer(modifier = Modifier.height(16.dp))

                OutlinedTextField(
                    value = serverAddr,
                    onValueChange = { serverAddr = it },
                    label = { Text("Relay Server (host:port)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = IntekRoyalBlue,
                        unfocusedBorderColor = IntekBorder,
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                    )
                )

                Spacer(modifier = Modifier.height(12.dp))

                OutlinedTextField(
                    value = targetId,
                    onValueChange = { targetId = it },
                    label = { Text("Remote PC ID (optional lookup)") },
                    placeholder = { Text("e.g. 782-499-750") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = IntekRoyalBlue,
                        unfocusedBorderColor = IntekBorder,
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                    )
                )

                Spacer(modifier = Modifier.height(18.dp))

                Button(
                    enabled = !isBusy,
                    onClick = {
                        isBusy = true
                        statusText = "Connecting to $serverAddr..."
                        statusColor = IntekRoyalBlue
                        scope.launch {
                            val result = testRelayConnection(
                                serverAddr = serverAddr.trim(),
                                myId = myDeviceId,
                                lookupId = targetId.trim()
                            )
                            statusText = result.first
                            statusColor = if (result.second) IntekGreen else IntekRed
                            isBusy = false
                        }
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = IntekRoyalBlue)
                ) {
                    Text(
                        text = if (isBusy) "Connecting..." else "Connect to Relay",
                        color = Color.White,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 15.sp
                    )
                }

                Spacer(modifier = Modifier.height(12.dp))

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Spacer(
                        modifier = Modifier
                            .size(8.dp)
                            .clip(RoundedCornerShape(50))
                            .background(statusColor)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = statusText,
                        color = statusColor,
                        fontSize = 12.sp,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }
        }
    }
}

private suspend fun testRelayConnection(
    serverAddr: String,
    myId: String,
    lookupId: String
): Pair<String, Boolean> = withContext(Dispatchers.IO) {
    try {
        val parts = serverAddr.split(":")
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
                .put("pubkey_hex", "android_preview")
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
