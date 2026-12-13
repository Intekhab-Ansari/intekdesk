package com.intekct.intekdesk

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val IntekNavy = Color(0xFF050E1E)
private val IntekRoyalBlue = Color(0xFF0A7AFF)
private val IntekSlate = Color(0xFF94A3B8)

private val IntekColorScheme = darkColorScheme(
    primary = IntekRoyalBlue,
    background = IntekNavy,
    surface = Color(0xFF0A1324),
    onPrimary = Color.White,
    onBackground = Color.White,
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(colorScheme = IntekColorScheme) {
                IntekDeskHome()
            }
        }
    }
}

@Composable
private fun IntekDeskHome() {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(IntekNavy)
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            text = "IntekDesk",
            color = Color.White,
            fontSize = 32.sp,
            fontWeight = FontWeight.ExtraBold
        )
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = "End-to-end encrypted remote control · No time limits",
            color = IntekSlate,
            fontSize = 13.sp
        )
        Spacer(modifier = Modifier.height(28.dp))
        Button(
            onClick = { /* Attach Rust core via uniffi-rs binding */ },
            colors = ButtonDefaults.buttonColors(containerColor = IntekRoyalBlue)
        ) {
            Text(text = "Start Secure Session", color = Color.White)
        }
    }
}
