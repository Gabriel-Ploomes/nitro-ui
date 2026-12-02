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
assert.deepEqual(names, ['Inbox', 'Home', 'Inbox'])
assert.notEqual(after.routes[0].key, after.routes[2].key)
console.log('After promoting Inbox to the sidebar:', after.routes)
