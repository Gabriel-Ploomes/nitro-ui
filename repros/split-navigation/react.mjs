import assert from 'node:assert/strict'
import { mock } from 'bun:test'
import { resolve } from 'node:path'

const packages = resolve(import.meta.dir, '../../packages')
const navigation = resolve(packages, 'nitro-ui-navigation')
const renderer = resolve(packages, 'nitro-ui-renderer')
const reactPath = Bun.resolveSync('react', navigation)
const corePath = Bun.resolveSync('@react-navigation/core', navigation)
const reconcilerPath = Bun.resolveSync('react-reconciler', renderer)
const { createElement } = await import(reactPath)
const { BaseNavigationContainer, createNavigationContainerRef } = await import(corePath)
const { default: createReconciler } = await import(reconcilerPath)

const nativeParent = {}
const subscription = { remove() {} }
let reportNativePop
class NativeSplit {
  isCollapsed = true
  displayMode = 'detailOnly'
  attachTo() {}
  removeFromParent() {}
  addOnCollapsedChangedListener() { return subscription }
  addOnDisplayModeChangedListener() { return subscription }
  addOnInspectorHiddenListener() { return subscription }
  addOnPopListener(listener) {
    reportNativePop = listener
    return subscription
  }
}

function Children({ children }) { return children }

await mock.module(`${navigation}/src/NativeSplitHost.ts`, () => ({ NativeSplitHost: Children }))
await mock.module(`${navigation}/src/StackScreen.tsx`, () => ({ StackScreen: Children }))
await mock.module(`${navigation}/src/specs/NavigationSplit.nitro.ts`, () => ({ NavigationSplit: NativeSplit }))
await mock.module(`${renderer}/src/index.ts`, () => ({ useRootContext: () => nativeParent }))

const { createSplitNavigator } = await import(`${navigation}/src/createSplitNavigator.tsx`)
const { useSplitView } = await import(`${navigation}/src/useSplitView.ts`)
const Split = createSplitNavigator()

function EmptyScreen() { return null }
function Inspector() {
  useSplitView()
  return null
}

const hostContext = {}
const reactRenderer = createReconciler({
  isPrimaryRenderer: true,
  supportsMutation: true,
  supportsMicrotasks: true,
  scheduleMicrotask: queueMicrotask,
  scheduleTimeout: setTimeout,
  cancelTimeout: clearTimeout,
  noTimeout: -1,
  getRootHostContext: () => hostContext,
  getChildHostContext: () => hostContext,
  getCurrentUpdatePriority: () => 32,
  resolveUpdatePriority: () => 32,
  setCurrentUpdatePriority() {},
  trackSchedulerEvent() {},
  resolveEventTimeStamp: () => performance.now(),
  resolveEventType: () => null,
  shouldAttemptEagerTransition: () => false,
  requestPostPaintCallback() {},
  prepareForCommit() {},
  resetAfterCommit() {},
  clearContainer() {},
  maySuspendCommit: () => false,
  waitForCommitToBeReady: () => null,
})

function mount(editProps, onError) {
  const ref = createNavigationContainerRef()
  const root = reactRenderer.createContainer({}, 1, null, false, false, '', onError, onError, onError, () => {}, null)
  const sidebar = createElement(Split.Screen, { name: 'Sidebar', component: EmptyScreen })
  const document = createElement(Split.Screen, { name: 'Document', component: EmptyScreen })
  const edit = createElement(Split.Screen, { name: 'Edit', component: EmptyScreen, ...editProps })
  const navigator = createElement(Split.Navigator, null, sidebar, document, edit)
  const initialState = { index: 2, routes: [{ name: 'Sidebar' }, { name: 'Document' }, { name: 'Edit' }] }
  const tree = createElement(BaseNavigationContainer, { ref: ref, initialState: initialState }, navigator)
  reactRenderer.updateContainerSync(tree, root)
  reactRenderer.flushSyncWork()
  return ref
}

let prevented = 0
function beforeRemove(event) {
  event.preventDefault()
  prevented++
}

const ref = mount({ listeners: { beforeRemove: beforeRemove } }, (error) => { throw error })
const before = ref.getCurrentRoute()
assert.equal(before.name, 'Edit')
reactRenderer.flushSyncFromReconciler(() => reportNativePop(1))
const after = ref.getCurrentRoute()
assert.equal(prevented, 1)
assert.equal(after.key, before.key)
console.log('beforeRemove cancelled the pop. React still focuses', after.name)

let inspectorError
mount({ options: { inspector: Inspector } }, (error) => { inspectorError = error })
assert.match(inspectorError?.message, /useSplitView must be used inside a split navigator/)
console.log('Rendering the inspector component threw:', inspectorError.message)
