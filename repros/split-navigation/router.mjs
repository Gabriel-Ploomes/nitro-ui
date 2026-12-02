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
assert.deepEqual(routes, ['B', 'Edit', 'A'])
assert.equal(result.routes[2].key, originalSidebar.key)
console.log('Route IDs after navigating back to Home(A):', routes)
