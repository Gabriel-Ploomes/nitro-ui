import assert from 'node:assert/strict'
import { SplitRouter } from '../../packages/nitro-ui-navigation/src/SplitRouter.ts'

const config = {
  routeNames: ['Home', 'Inbox'],
  routeParamList: {},
  routeGetIdList: { Inbox: () => 'single-inbox' },
}
const router = SplitRouter({})
const initial = router.getInitialState(config)
const openInbox = router.actionCreators.showDetail('Inbox')
const before = router.getStateForAction(initial, openInbox, config)
const after = router.getStateForRouteNamesChange(before, {
  ...config,
  routeNames: ['Inbox', 'Home'],
  routeKeyChanges: [],
})
const names = after.routes.map((route) => route.name)
assert.deepEqual(names, ['Inbox'])
assert.equal(after.routes[0].key, before.routes[1].key)
console.log('After promoting Inbox to the sidebar:', after.routes)

const multipleHomes = {
  routeNames: ['Home', 'Thread', 'Edit'],
  routeParamList: { Home: { id: 'A' } },
  routeGetIdList: { Home: ({ params }) => params?.id },
}
let state = router.getInitialState(multipleHomes)
const originalSidebar = state.routes[0]
for (const [name, params] of [['Thread'], ['Home', { id: 'B' }], ['Edit']]) {
  const action = router.actionCreators.push(name, params)
  state = router.getStateForAction(state, action, multipleHomes)
}
const returnToSidebar = { type: 'NAVIGATE', payload: { name: 'Home', params: { id: 'A' } } }
const result = router.getStateForAction(state, returnToSidebar, multipleHomes)
const routes = result.routes.map((route) => route.params?.id ?? route.name)
assert.deepEqual(routes, ['A'])
assert.equal(result.routes[0].key, originalSidebar.key)
console.log('Route IDs after navigating back to Home(A):', routes)

const homeA = router.getInitialState(multipleHomes)
const pushHomeB = router.actionCreators.push('Home', { id: 'B' })
const twoHomes = router.getStateForAction(homeA, pushHomeB, multipleHomes)
const backToA = router.getStateForAction(twoHomes, returnToSidebar, multipleHomes)
const compactCase = backToA.routes.map((route) => route.params?.id)
assert.deepEqual(compactCase, ['A'])
assert.equal(backToA.routes[0].key, twoHomes.routes[0].key)
console.log('Adjacent Home routes: navigating to A from [A, B] leaves', compactCase)

const [a, b] = twoHomes.routes
const reset = { type: 'RESET', payload: { index: 1, routes: [b, a] } }
const afterReset = router.getStateForAction(twoHomes, reset, multipleHomes)
const resetIds = afterReset.routes.map((route) => route.params.id)
assert.deepEqual(resetIds, ['B', 'A'])
assert.equal(afterReset.routes[0].key, b.key)
assert.equal(afterReset.routes[1].key, a.key)
console.log('Resetting to [B, A] with both existing route keys leaves', resetIds)
