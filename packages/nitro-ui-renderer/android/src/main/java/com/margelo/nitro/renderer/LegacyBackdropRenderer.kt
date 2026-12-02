package com.margelo.nitro.renderer

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.View
import java.lang.ref.WeakReference
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import kotlin.math.ceil
import kotlin.math.roundToInt

internal class LegacyBackdropRenderer(view: View) {
  private val owner = WeakReference(view)
  private val transform = Matrix()
  private val previousTransform = Matrix()
  private val inverse = Matrix()
  private val paint = Paint(Paint.FILTER_BITMAP_FLAG)
  private val destination = RectF()
  private val retry = Runnable { owner.get()?.invalidate() }
  private var previousSource: WeakReference<BlurTargetGroup>? = null
  private var previousRevision = 0
  private var nextCaptureAt = 0L
  private var capturing = false
  private var generation = 0L
  private var frame: Frame? = null
  private var published: Frame? = null

  fun clear(): Boolean {
    val hadOutput = published != null
    if (previousSource == null && !hadOutput) return false
    generation++
    previousSource = null
    published = null
    frame = null
    owner.get()?.removeCallbacks(retry)
    return hadOutput
  }

  fun request(source: BlurTargetGroup, blur: View, parameters: BackdropParameters) {
    if (capturing) return
    if (!backdropTransform(source, blur, transform, inverse)) {
      if (clear()) blur.invalidate()
      return
    }
    val previous = frame
    if (previous?.parameters == parameters && previousSource?.get() === source &&
        previousRevision == source.drawingRevision && previousTransform == transform) {
      return
    }
    val now = SystemClock.uptimeMillis()
    if (now < nextCaptureAt) {
      blur.removeCallbacks(retry)
      blur.postDelayed(retry, nextCaptureAt - now)
      return
    }
    previousSource = WeakReference(source)
    previousRevision = source.drawingRevision
    previousTransform.set(transform)
    val next = if (previous?.parameters == parameters) previous else Frame(parameters)
    frame = next
    val canvas = next.canvas
    next.capture.eraseColor(Color.TRANSPARENT)
    val save = canvas.save()
    try {
      canvas.translate(next.padding.toFloat(), next.padding.toFloat())
      canvas.scale(1f / next.scale, 1f / next.scale)
      canvas.concat(transform)
      source.draw(canvas)
    } catch (error: IllegalArgumentException) {
      // A software canvas cannot draw hardware-only bitmap resources.
      if (error.message?.contains("hardware bitmap", ignoreCase = true) != true) throw error
      if (published != null) blur.invalidate()
      published = null
      return
    } finally {
      canvas.restoreToCount(save)
    }
    nextCaptureAt = now + CAPTURE_INTERVAL_MS
    val token = generation
    capturing = true
    workers.execute {
      next.filter()
      mainHandler.post {
        capturing = false
        val view = owner.get()
        if (view?.isAttachedToWindow == true) {
          if (generation == token) {
            next.output.setPixels(next.pixels, 0, next.width, 0, 0, next.width, next.height)
            published = next
          }
          view.invalidate()
        }
      }
    }
  }

  fun draw(canvas: Canvas, parameters: BackdropParameters) {
    val frame = published ?: return
    if (frame.parameters != parameters) return
    val source = previousSource?.get() ?: return
    paint.alpha = (source.alpha * 255).roundToInt()
    val offset = frame.padding * frame.scale
    destination.set(-offset, -offset, frame.width * frame.scale - offset, frame.height * frame.scale - offset)
    canvas.drawBitmap(frame.output, null, destination, paint)
  }

  private class Frame(val parameters: BackdropParameters) {
    val scale = maxOf(2f, (maxOf(parameters.width, parameters.height) + parameters.maximumRadius * 4f) / 320f)
    val padding = ceil(parameters.maximumRadius * 2f / scale).toInt()
    val width = ceil(parameters.width / scale).toInt() + padding * 2
    val height = ceil(parameters.height / scale).toInt() + padding * 2
    val capture: Bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val output: Bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(capture)
    val pixels = IntArray(width * height)
    private val intermediate = IntArray(width * height)
    private val vertical = parameters.axis == BlurAxis.VERTICAL
    private val gradient = if (vertical) height else width
    private val extent = if (vertical) parameters.height else parameters.width
    private val radii = IntArray(gradient) { coordinate ->
      val fraction = ((coordinate + 0.5f - padding) * scale / extent).coerceIn(0f, 1f)
      val radius = parameters.start + (parameters.end - parameters.start) * fraction
      // Match the standard deviation of the shader's truncated Gaussian with one box pass.
      (radius * 0.58f / scale).roundToInt()
    }
    private val filter = BackdropBoxBlur(maxOf(width, height))

    fun filter() {
      capture.getPixels(pixels, 0, width, 0, 0, width, height)
      filter.pass(pixels, intermediate, width, height, vertical, radii, varyAlongLine = true)
      filter.pass(intermediate, pixels, width, height, !vertical, radii, varyAlongLine = false)
    }
  }

  companion object {
    private const val CAPTURE_INTERVAL_MS = 33L
    private val mainHandler = Handler(Looper.getMainLooper())
    private val workers = ThreadPoolExecutor(0, 1, 3, TimeUnit.SECONDS, LinkedBlockingQueue()) { work ->
      Thread(work, "Nitro backdrop blur").apply { priority = Thread.MIN_PRIORITY }
    }
  }
}
