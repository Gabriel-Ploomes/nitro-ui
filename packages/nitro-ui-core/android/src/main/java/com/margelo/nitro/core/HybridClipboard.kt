package com.margelo.nitro.core

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context

class HybridClipboard : HybridClipboardSpec() {
  companion object : HybridClipboardSpec.Companion {
    private lateinit var context: Context

    internal fun initialize(context: Context) {
      this.context = context.applicationContext
    }

    private val clipboard: ClipboardManager
      get() = context.getSystemService(ClipboardManager::class.java)

    override fun getString(): Promise<String?> {
      // Android returns no clip while the app is in the background.
      val clip = clipboard.primaryClip
      if (clip == null || clip.itemCount == 0 || !clip.description.hasMimeType("text/*")) {
        return Promise.resolved(null)
      }
      // Reads plain text from styled text and links, too.
      return Promise.resolved(clip.getItemAt(0).coerceToText(context).toString())
    }

    override fun setString(text: String) {
      clipboard.setPrimaryClip(ClipData.newPlainText(null, text))
    }

    // Reading only the description doesn't show Android's notice that the app read the clipboard.
    override fun hasString(): Boolean = clipboard.primaryClipDescription?.hasMimeType("text/*") == true
  }
}
