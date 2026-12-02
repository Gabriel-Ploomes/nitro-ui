import { createContext, useContext, useState, type ComponentProps, type ReactNode, type RefAttributes } from 'react'
import { viewPropsSetters } from '../ViewPropSetters'
import { registerView } from '../ViewRegistry'
import { View, type SharedViewProps } from './View'
import type { BlurMaterial as UIKitBlurMaterial } from '../specs/BlurMaterial'
import type { BlurRadii } from '../specs/BlurRadii'
import { NativeBlurTargetView } from '../specs/NativeBlurTargetView.nitro'
import { NativeBlurView } from '../specs/NativeBlurView.nitro'

/** A linear change in radius from top to bottom or left to right. Radii are in dp. */
export type BlurGradient = BlurRadii
export type BlurMaterial = UIKitBlurMaterial | 'none'

export interface AndroidBlurOptions {
  /** A uniform or linearly varying radius in dp. */
  radius: number | BlurGradient
}

export interface BlurBackdropProps extends SharedViewProps {
  /** The UIKit material on iOS. Defaults to `'systemMaterial'`. Use `'none'` to disable it. */
  material?: BlurMaterial
  /** Android blur radius for a backdrop placed in a Blur.Surface overlay. */
  android?: AndroidBlurOptions
}

export interface BlurSurfaceProps extends ComponentProps<typeof View> {
  /** Backdrop views drawn above the surface's children. */
  overlay: ReactNode
}

export interface BlurBackdropHostProps extends Omit<BlurBackdropProps, 'android'> {
  android?: AndroidBlurOptions & { target: NativeBlurTargetView | null }
}

const SurfaceTarget = createContext<NativeBlurTargetView | null>(null)

const BackdropHost = registerView('Blur.Backdrop', () => new NativeBlurView(), {
  ...viewPropsSetters,
  material: (view, material) => {
    view.material = material === 'none' ? undefined : (material ?? 'systemMaterial')
  },
  android: (view, options) => {
    if (options == null) {
      view.setAndroidBlur(undefined, undefined)
      return
    }
    const radius = options.radius
    let radii: BlurRadii
    if (typeof radius === 'number') {
      radii = { axis: 'vertical', startRadius: radius, endRadius: radius }
    } else {
      radii = radius
    }
    if (!Number.isFinite(radii.startRadius) || !Number.isFinite(radii.endRadius)
      || radii.startRadius < 0 || radii.endRadius < 0) {
      throw new RangeError('Blur radii must be finite non-negative numbers.')
    }
    view.setAndroidBlur(options.target ?? undefined, radii)
  },
})

const Target = registerView('Blur.Target', () => new NativeBlurTargetView(), viewPropsSetters)

function Surface({ children, overlay, ...props }: BlurSurfaceProps) {
  const [target, setTarget] = useState<NativeBlurTargetView | null>(null)

  return (
    <View {...props}>
      <Target ref={setTarget} layout={{ flex: 1 }}>{children}</Target>
      <SurfaceTarget.Provider value={target}>{overlay}</SurfaceTarget.Provider>
    </View>
  )
}

function Backdrop({ android, ...props }: BlurBackdropProps & RefAttributes<NativeBlurView>) {
  const target = useContext(SurfaceTarget)

  return <BackdropHost {...props} android={android && { radius: android.radius, target }} />
}

export const Blur = {
  /** Groups a source and its overlay so Android can sample the source. */
  Surface,
  /** Blurs the backdrop while keeping its children sharp. */
  Backdrop,
} as const
