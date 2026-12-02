import type { StackTransitionInterpolator, StackTransitionStyle } from './specs/StackTransition'

const none: StackTransitionInterpolator = () => undefined

const fade: StackTransitionInterpolator = ({ progress }) => ({
  incoming: { opacity: progress },
  outgoing: { opacity: 1 - progress },
})

function ease(progress: number): number {
  return progress * progress * (3 - 2 * progress)
}

function horizontal(direction: 1 | -1, parallax: boolean): StackTransitionInterpolator {
  return ({ operation, progress, width, isAndroid }) => {
    const opening = operation === 'push'
    const distance = width * direction
    const amount = ease(progress)
    const foreground: StackTransitionStyle = { translateX: distance * (opening ? 1 - amount : amount) }
    const background: StackTransitionStyle = {
      translateX: -distance * (parallax ? 0.3 : 1) * (opening ? amount : 1 - amount),
    }
    if (parallax) {
      background.dimOpacity = 0.16 * (opening ? amount : 1 - amount)
      // Android draws a removed fragment behind the re-entering fragment.
      if (isAndroid && !opening) {
        const hidden = 0.7 * (1 - amount)
        if (direction === 1) background.clipRight = hidden
        else background.clipLeft = hidden
      }
    }
    return opening ? { incoming: foreground, outgoing: background } : { incoming: background, outgoing: foreground }
  }
}

function vertical(direction: 1 | -1, withFade: boolean): StackTransitionInterpolator {
  return ({ operation, progress, height, isAndroid }) => {
    const opening = operation === 'push'
    const amount = ease(progress)
    const distance = opening ? 1 - amount : amount
    const foreground: StackTransitionStyle = {
      translateY: height * direction * (withFade ? 0.08 : 1) * distance,
    }
    if (withFade) foreground.opacity = 1 - distance
    if (opening) return { incoming: foreground }
    if (!isAndroid) return { outgoing: foreground }
    if (withFade) return { incoming: { opacity: amount }, outgoing: foreground }
    const incoming = direction === 1 ? { clipBottom: 1 - amount } : { clipTop: 1 - amount }
    return { incoming: incoming, outgoing: foreground }
  }
}

const slideFromRight = horizontal(1, false)
const slideFromLeft = horizontal(-1, false)
const iosFromRight = horizontal(1, true)
const iosFromLeft = horizontal(-1, true)

const simplePush: StackTransitionInterpolator = (input) => {
  return input.isRTL ? iosFromLeft(input) : iosFromRight(input)
}

const flip: StackTransitionInterpolator = ({ operation, progress, isRTL }) => {
  const amount = ease(progress)
  const direction = (operation === 'push' ? 1 : -1) * (isRTL ? -1 : 1)
  return {
    outgoing: { rotationY: -direction * amount * 180, opacity: amount < 0.5 ? 1 : 0 },
    incoming: { rotationY: direction * (1 - amount) * 180, opacity: amount < 0.5 ? 0 : 1 },
  }
}

export const StackTransitions = {
  system: 'system',
  none: none,
  fade: fade,
  fadeFromBottom: vertical(1, true),
  fadeFromTop: vertical(-1, true),
  slideFromBottom: vertical(1, false),
  slideFromTop: vertical(-1, false),
  slideFromRight: slideFromRight,
  slideFromLeft: slideFromLeft,
  iosFromRight: iosFromRight,
  iosFromLeft: iosFromLeft,
  simplePush: simplePush,
  flip: flip,
} as const
