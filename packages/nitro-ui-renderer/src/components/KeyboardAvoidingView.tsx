import { useContext, useLayoutEffect, useRef, useState } from 'react'
import { RendererContext } from '../contexts/RendererContext'
import { useRootContext } from '../hooks/useRootContext'
import type { LayoutStyleProps } from '../types/LayoutStyleProps'
import { View, type ViewProps, type ViewRef } from './View'

export interface KeyboardAvoidingViewProps extends ViewProps {
  /** Layout of the children inside the visible area. */
  contentLayout?: Omit<LayoutStyleProps, 'position' | 'top' | 'right' | 'bottom' | 'left' | 'width' | 'height'>
}

/** Fits its content above the docked keyboard and the bottom safe area. Defaults to `flex: 1`. */
export function KeyboardAvoidingView({ children, layout, contentLayout, ...props }: KeyboardAvoidingViewProps) {
  const controller = useRootContext()
  const renderer = useContext(RendererContext)
  const ref = useRef<ViewRef>(null)
  const [bottomInset, setBottomInset] = useState(0)

  useLayoutEffect(() => {
    const view = ref.current
    if (view === null || renderer === undefined) return

    const root = controller.view
    let previousInset: number | undefined
    const updateInset = () => {
      const { height } = view.getFrame()
      const rootFrame = root.getFrameInWindow()
      const frame = view.getFrameInWindow()
      const safeBottom = rootFrame.y + rootFrame.height - root.safeAreaInsets.bottom
      const visibleBottom = safeBottom - controller.keyboardInset
      const next = Math.min(height, Math.max(0, frame.y + frame.height - visibleBottom))
      if (next === previousInset) return
      previousInset = next
      setBottomInset(next)
    }

    const keyboard = controller.addOnKeyboardInsetChangedListener(updateInset)
    const safeArea = controller.addOnSafeAreaInsetsChangedListener(updateInset)
    const removeLayoutListener = renderer.addLayoutListener(updateInset)
    updateInset()
    return () => {
      removeLayoutListener()
      keyboard.remove()
      safeArea.remove()
    }
  }, [controller, renderer])

  return (
    <View {...props} ref={ref} layout={{ flex: 1, ...layout }}>
      {/* Keep the measured bounds fixed while the keyboard changes the space inside them. */}
      <View layout={{ ...contentLayout, position: 'absolute', top: 0, right: 0, bottom: bottomInset, left: 0 }}>
        {children}
      </View>
    </View>
  )
}
