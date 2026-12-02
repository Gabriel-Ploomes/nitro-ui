import assert from 'node:assert/strict'
import { mock } from 'bun:test'
import { resolve } from 'node:path'

const packages = resolve(import.meta.dir, '../../packages')
const navigation = resolve(packages, 'nitro-ui-navigation')
const renderer = resolve(packages, 'nitro-ui-renderer')
const reactPath = Bun.resolveSync('react', navigation)
const corePath = Bun.resolveSync('@react-navigation/core', navigation)
const reconcilerPath = Bun.resolveSync('react-reconciler', renderer)
const { createElement, useEffect, useState } = await import(reactPath)
const { BaseNavigationContainer, createNavigationContainerRef } = await import(corePath)
const { default: createReconciler } = await import(reconcilerPath)

const nativeParent = {}
const subscription = { remove() {} }
let restores = 0
let reportNativePop
class NativeSplit {
  isCollapsed = true
  displayMode = 'detailOnly'
  restoreScreens() { restores++ }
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
let nativeInspectorVisible
function SplitHost(props) {
  nativeInspectorVisible = props.inspectorVisible
  return props.children
}

await mock.module(`${navigation}/src/NativeSplitHost.ts`, () => ({ NativeSplitHost: SplitHost }))
await mock.module(`${navigation}/src/StackScreen.tsx`, () => ({ StackScreen: Children }))
await mock.module(`${navigation}/src/specs/NavigationSplit.nitro.ts`, () => ({ NavigationSplit: NativeSplit }))
await mock.module(`${renderer}/src/index.ts`, () => ({ useRootContext: () => nativeParent }))

const { createSplitNavigator } = await import(`${navigation}/src/createSplitNavigator.tsx`)
const { useSplitView } = await import(`${navigation}/src/useSplitView.ts`)
const Split = createSplitNavigator()

function EmptyScreen() { return null }
let inspectorMounted = false
function Inspector() {
  useSplitView()
  inspectorMounted = true
  return null
}

let currentPriority = 0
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
  getCurrentUpdatePriority: () => currentPriority,
  resolveUpdatePriority: () => currentPriority || 32,
  setCurrentUpdatePriority(priority) { currentPriority = priority },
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

function mount(editProps, onError, confirmProps = {}) {
  const ref = createNavigationContainerRef()
  const root = reactRenderer.createContainer({}, 1, null, false, false, '', onError, onError, onError, () => {}, null)
  const sidebar = createElement(Split.Screen, { name: 'Sidebar', component: EmptyScreen })
  const document = createElement(Split.Screen, { name: 'Document', component: EmptyScreen })
  const edit = createElement(Split.Screen, { name: 'Edit', component: EmptyScreen, ...editProps })
  const confirm = createElement(Split.Screen, { name: 'ConfirmDiscard', component: EmptyScreen, ...confirmProps })
  const navigator = createElement(Split.Navigator, null, sidebar, document, edit, confirm)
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
const inspector = createElement(Inspector)
mount({ options: { inspector } }, (error) => { inspectorError = error })

assert.equal(inspectorError, undefined)
assert.equal(inspectorMounted, true)
assert.equal(restores, 1)
console.log('Plain cancellation called restoreScreens once; inspector mounted under its provider')
restores = 0
const confirmRef = mount({ listeners: ({ navigation }) => ({
  beforeRemove(event) {
    event.preventDefault()
    navigation.push('ConfirmDiscard')
  },
}) }, (error) => { throw error })
reactRenderer.flushSyncFromReconciler(() => reportNativePop(1))
const afterPush = confirmRef.getRootState()
const routeNames = afterPush.routes.map((route) => route.name)
assert.equal(restores, 1)
console.log('After cancelled pop and confirm push:', routeNames, 'restores:', restores)
assert.equal(confirmRef.getCurrentRoute().name, 'ConfirmDiscard')
reactRenderer.flushSyncFromReconciler(() => confirmRef.goBack())
console.log('After dismissing confirmation, React focuses', confirmRef.getCurrentRoute().name)
assert.equal(confirmRef.getCurrentRoute().name, 'Edit')
const allowedRef = mount({}, (error) => { throw error })
restores = 0
reactRenderer.flushSyncFromReconciler(() => reportNativePop(1))
const allowedRoute = allowedRef.getCurrentRoute()
assert.equal(allowedRoute.name, 'Document')
assert.equal(restores, 0)
console.log('Allowed Back: React focuses', allowedRoute.name)

let editorNavigation
let renderError
function EditScreen({ navigation }) {
  editorNavigation = navigation
  return null
}
function DocumentInspector() {
  useSplitView()
  useState('document')
  return null
}
let historyMounted = false
function HistoryInspector() {
  useSplitView()
  useState('history')
  useEffect(() => { historyMounted = true }, [])
  return null
}
const documentInspector = createElement(DocumentInspector)
mount({ component: EditScreen, options: { inspector: documentInspector } }, (error) => { renderError = error })
assert.equal(renderError, undefined)
const historyInspector = createElement(HistoryInspector)
reactRenderer.flushSyncFromReconciler(() => editorNavigation.setOptions({ inspector: historyInspector }))
assert.equal(renderError, undefined)
assert.equal(historyMounted, true)
console.log('Switching inspector elements mounted HistoryInspector with its different hooks')

let latestSplit
let navForOption
function ConditionalEdit({ navigation }) {
  latestSplit = useSplitView()
  navForOption = navigation
  return null
}
mount({ component: ConditionalEdit, options: { inspector: documentInspector } }, (error) => { throw error })
reactRenderer.flushSyncFromReconciler(() => latestSplit.showInspector())
assert.equal(nativeInspectorVisible, true)
const enabled = false
const conditionalInspector = enabled && documentInspector
reactRenderer.flushSyncFromReconciler(() => navForOption.setOptions({ inspector: conditionalInspector }))
console.log('Conditional false after opening: native visible', nativeInspectorVisible, 'useSplitView visible', latestSplit.isInspectorVisible)
assert.equal(nativeInspectorVisible, false)
assert.equal(latestSplit.isInspectorVisible, false)
reactRenderer.flushSyncFromReconciler(() => navForOption.setOptions({ inspector: null }))
assert.equal(nativeInspectorVisible, false)
console.log('Conditional null after opening: native visible', nativeInspectorVisible)

let confirmSplit
let confirmNavigation
function ConfirmScreen({ navigation }) {
  confirmSplit = useSplitView()
  confirmNavigation = navigation
  return null
}
function fail(error) { throw error }
for (const sourceHasInspector of [false, true]) {
  const confirmOptions = { inspector: sourceHasInspector ? documentInspector : undefined }
  const confirmScreen = { component: ConfirmScreen, options: confirmOptions }
  const batchedRef = mount({ options: { inspector: documentInspector } }, fail, confirmScreen)
  reactRenderer.flushSyncFromReconciler(() => batchedRef.navigate('ConfirmDiscard'))
  if (sourceHasInspector) {
    reactRenderer.flushSyncFromReconciler(() => confirmSplit.showInspector())
    assert.equal(nativeInspectorVisible, true)
    reactRenderer.flushSyncFromReconciler(() => confirmSplit.hideInspector())
  }
  assert.equal(nativeInspectorVisible, false)
  reactRenderer.flushSyncFromReconciler(() => {
    confirmSplit.showInspector()
    confirmNavigation.goBack()
  })
  await new Promise((resolve) => setTimeout(resolve, 0))
  reactRenderer.flushSyncWork()
  const backOnEdit = batchedRef.getCurrentRoute()
  assert.equal(backOnEdit.name, 'Edit')
  assert.equal(nativeInspectorVisible, false)
  console.log('Inspector on source:', sourceHasInspector, 'visible on Edit after showInspector() and goBack():', nativeInspectorVisible)
}
