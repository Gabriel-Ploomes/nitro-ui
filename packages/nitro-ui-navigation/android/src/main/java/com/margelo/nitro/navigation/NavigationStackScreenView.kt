package com.margelo.nitro.navigation

import android.content.Context
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout

// Keep the fragment transition on its own view so app updates can still style the content.
internal class NavigationStackScreenView(context: Context, val content: View) : LinearLayout(context) {
  init {
    orientation = VERTICAL
    addView(content, LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
  }

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    return isEnabled && super.dispatchTouchEvent(event)
  }
}
