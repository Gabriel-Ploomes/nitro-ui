package com.margelo.nitro.navigation

import android.os.Looper
import android.view.View
import android.window.BackEvent
import androidx.activity.BackEventCompat
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridViewController
import com.margelo.nitro.renderer.LayoutNode
import java.time.Duration
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.Implements
import org.robolectric.annotation.LooperMode
import org.robolectric.shadows.ShadowChoreographer

// The JVM test uses Android layout directly. Only the native layout engine needs a shadow.
@Implements(LayoutNode::class, isInAndroidSdk = false, callThroughByDefault = false)
class ShadowLayoutNode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class PredictiveBackTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val dispatcher get() = activity.onBackPressedDispatcher
  private val frameTime = Duration.ofMillis(16)
  private val frames = mutableListOf<AndroidBackTransitionInput>()
  private var poppedScreens = 0.0
  private lateinit var root: HybridNavigationScreen
  private lateinit var incoming: HybridNavigationScreen
  private lateinit var outgoing: HybridNavigationScreen

  @Before fun mountStack() {
    ShadowChoreographer.setPaused(true)
    ShadowChoreographer.setFrameDelay(frameTime)
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
    val host = FragmentContainerView(activity)
    host.id = View.generateViewId()
    activity.setContentView(host)

    val parent = HybridViewController()
    val stack = HybridNavigationStack.constructor()
    parent.fragment.content = stack.nativeState.view
    val transaction = activity.supportFragmentManager.beginTransaction()
    transaction.add(host.id, parent.fragment)
    transaction.commitNow()
    val transition = Callback.native { input: AndroidBackTransitionInput ->
      frames.add(input)
      AndroidBackTransitionFrame(outgoing = null, incoming = null)
    }
    root = HybridNavigationScreen.constructor()
    incoming = HybridNavigationScreen.constructor()
    outgoing = HybridNavigationScreen.constructor()
    incoming.androidBackTransition = transition
    outgoing.androidBackTransition = transition
    stack.appendChild(root)
    stack.appendChild(incoming)
    stack.appendChild(outgoing)
    stack.attachTo(parent)
    val listener = Callback.native { count: Double ->
      poppedScreens += count
    }
    stack.addOnPopListener(listener)
    advanceFrames(60)
  }

  @After fun unmountStack() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  private fun advanceFrames(count: Int) {
    val main = Looper.getMainLooper()
    val clock = shadowOf(main)
    repeat(count) { clock.idleFor(frameTime) }
  }

  private fun swipeEvent(progress: Float) = BackEventCompat(0f, 20f, progress, BackEventCompat.EDGE_LEFT)

  private fun startSwipe() {
    val start = swipeEvent(0f)
    val halfway = swipeEvent(0.5f)
    dispatcher.dispatchOnBackStarted(start)
    dispatcher.dispatchOnBackProgressed(halfway)
    val previewStarted = frames.any { it.progress == 0.5 }
    assertTrue("The outgoing route must receive gesture progress", previewStarted)
  }

  @Test fun oneConfirmedSwipePopsOneScreen() {
    startSwipe()
    dispatcher.onBackPressed()
    advanceFrames(20)
    assertEquals(1.0, poppedScreens, 0.0)
    assertEquals(View.VISIBLE, incoming.nativeState.view.visibility)
  }

  @Test fun twoBackActionsDuringTheFinishingAnimationPopTwoScreens() {
    startSwipe()
    dispatcher.onBackPressed()
    advanceFrames(1)
    val next = swipeEvent(0f)
    dispatcher.dispatchOnBackStarted(next)
    val halfway = swipeEvent(0.5f)
    dispatcher.dispatchOnBackProgressed(halfway)
    advanceFrames(4)
    dispatcher.onBackPressed()
    advanceFrames(30)
    assertEquals(2.0, poppedScreens, 0.0)
    assertEquals(View.VISIBLE, root.nativeState.view.visibility)
  }

  @Test fun cancellingPreservesAnOpacityChangeMadeDuringTheSwipe() {
    startSwipe()
    outgoing.viewController.view.opacity = 0.4
    dispatcher.dispatchOnBackCancelled()
    advanceFrames(20)
    assertEquals(0.4, outgoing.viewController.view.opacity, 0.00001)
  }

  @Test fun buttonBackDoesNotReportAnEdgeSwipe() {
    // Replay the API 36 button event through AndroidX on the same Robolectric SDK as the swipe tests.
    val button = BackEventCompat(Float.NaN, Float.NaN, 0f, BackEvent.EDGE_NONE)
    dispatcher.dispatchOnBackStarted(button)
    dispatcher.onBackPressed()
    advanceFrames(20)
    assertEquals(1.0, poppedScreens, 0.0)
    for (frame in frames) {
      val edge = frame.swipeEdge
      val isSwipe = edge == AndroidBackSwipeEdge.LEFT || edge == AndroidBackSwipeEdge.RIGHT
      assertFalse("Button Back reported $edge with touchOffsetY=${frame.touchOffsetY}", isSwipe)
      val finiteOffset = frame.touchOffsetY.isFinite()
      assertTrue("Button Back supplied an invalid offset", finiteOffset)
    }
  }

  @Test fun cancellationAtRestCleansUpWithoutAnotherAnimation() {
    startSwipe()
    val atEdge = swipeEvent(0f)
    dispatcher.dispatchOnBackProgressed(atEdge)
    dispatcher.dispatchOnBackCancelled()
    val frameCount = frames.size
    advanceFrames(6)
    val extraFrames = frames.size - frameCount
    val visibility = incoming.nativeState.view.visibility
    assertEquals("Preview still visible after 96 ms and $extraFrames extra frames", View.GONE, visibility)
    assertEquals("Interpolator calls after the gesture returned to rest", 0, extraFrames)
  }
}
