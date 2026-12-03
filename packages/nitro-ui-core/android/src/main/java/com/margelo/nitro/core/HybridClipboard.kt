package com.margelo.nitro.core

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

class HybridClipboard : HybridClipboardSpec() {
  companion object : HybridClipboardSpec.Companion {
    private lateinit var context: Context
    private lateinit var clipboard: ClipboardManager

    // Each clipboard call is a Binder call to the system clipboard service, and JavaScript runs on the main thread.
    // Writes run on this thread, in call order, and reads wait for the writes queued before them.
    private val writes = Executors.newSingleThreadExecutor { Thread(it, "NitroClipboard") }
    private val pendingWrites = AtomicInteger()

    internal fun initialize(context: Context) {
      this.context = context.applicationContext
      clipboard = this.context.getSystemService(ClipboardManager::class.java)
    }

    private fun awaitWrites() {
      if (pendingWrites.get() > 0) writes.submit {}.get()
    }

    override fun getString(): Promise<String?> = Promise.parallel {
      awaitWrites()
      // Android returns no clip while the app is in the background.
      val clip = clipboard.primaryClip
      if (clip == null || clip.itemCount == 0 || !clip.description.hasMimeType("text/*")) {
        null
      } else {
        // Reads plain text from styled text and links, too. This can read a content URI, so it stays off the main thread.
        clip.getItemAt(0).coerceToText(context).toString()
      }
    }

    override fun setString(text: String): Promise<Unit> {
      pendingWrites.incrementAndGet()
      // Rejects when Binder refuses the clip, such as text over about 1 MB.
      return Promise.parallel(writes) {
        try {
          clipboard.setPrimaryClip(ClipData.newPlainText(null, text))
        } finally {
          pendingWrites.decrementAndGet()
        }
      }
    }

    // Runs after the writes queued before it, so the answer matches what JavaScript wrote.
    override fun hasString(): Promise<Boolean> = Promise.parallel(writes) {
      // Reading only the description doesn't show Android's notice that the app read the clipboard.
      clipboard.primaryClipDescription?.hasMimeType("text/*") == true
    }
  }
}
