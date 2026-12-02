import {
  StackActions,
  StackRouter,
  type CommonNavigationAction,
  type ParamListBase,
  type Router,
  type RouterConfigOptions,
  type StackActionType,
  type StackNavigationState,
  type StackRouterOptions,
} from '@react-navigation/routers'

type ShowDetailAction = {
  type: 'SHOW_DETAIL'
  payload: { name: string; params?: object }
  source?: string
  target?: string
}

type SplitActionType = StackActionType | ShowDetailAction

type SplitRoute = StackNavigationState<ParamListBase>['routes'][number]

/** Navigation commands a split navigator adds to those of a stack. */
export type SplitActionHelpers<ParamList extends ParamListBase> = {
  /**
   * Show a screen beside the sidebar, closing the screens opened from it before.
   *
   * @param screen Name of the route to show.
   * @param [params] Params object for the route.
   */
  showDetail<RouteName extends keyof ParamList>(
    ...args: RouteName extends unknown
      ? undefined extends ParamList[RouteName]
        ? [screen: RouteName, params?: ParamList[RouteName]]
        : [screen: RouteName, params: ParamList[RouteName]]
      : never
  ): void
}

const SplitActions = {
  ...StackActions,
  showDetail(name: string, params?: object): ShowDetailAction {
    return { type: 'SHOW_DETAIL', payload: { name: name, params: params } }
  },
}

/** A stack router whose first route is the sidebar. */
export function SplitRouter(options: StackRouterOptions): Router<StackNavigationState<ParamListBase>, CommonNavigationAction | SplitActionType> {
  const stack = StackRouter(options)
  // With no initial route named, a stack starts on the navigator's first screen, which is the sidebar.
  const sidebarStack = StackRouter({})
  // An initial route, a link, a parent navigator or an action on the sidebar itself can leave the state starting on another screen.
  // That screen then opens from the sidebar: the one the state had, or a new one.
  const withSidebar = (state: StackNavigationState<ParamListBase>, config: RouterConfigOptions, previous?: SplitRoute) => {
    const first = state.routes[0]
    if (first === undefined || first.key === previous?.key) {
      return state
    }
    // Navigating by ID can move the sidebar past another instance with the same name.
    let position = -1
    if (previous !== undefined) {
      position = state.routes.findIndex((route) => route.key === previous.key)
    }
    if (position === -1) {
      position = state.routes.findIndex((route) => route.name === config.routeNames[0])
    }
    if (position === 0) {
      return state
    }
    if (position > 0) {
      const routes = state.routes.slice(position)
      return { ...state, index: routes.length - 1, routes: routes }
    }
    let sidebar: SplitRoute | undefined
    if (previous?.name === config.routeNames[0]) {
      sidebar = previous
    } else {
      sidebar = sidebarStack.getInitialState(config).routes[0]
    }
    if (sidebar === undefined) {
      return state
    }
    return { ...state, index: state.index + 1, routes: [sidebar, ...state.routes] }
  }
  return {
    ...stack,
    actionCreators: SplitActions,
    getInitialState(config) {
      return withSidebar(stack.getInitialState(config), config)
    },
    getRehydratedState(partialState, config) {
      return withSidebar(stack.getRehydratedState(partialState, config), config)
    },
    getStateForRouteNamesChange(state, config) {
      return withSidebar(stack.getStateForRouteNamesChange(state, config), config)
    },
    getStateForRouteFocus(state, key) {
      // The sidebar stays on screen beside a detail, so a navigator inside it must not close that detail.
      if (state.routes[0]?.key === key) {
        return state
      }
      return stack.getStateForRouteFocus(state, key)
    },
    getStateForAction(state, action, configOptions) {
      if (action.type !== 'SHOW_DETAIL') {
        const next = stack.getStateForAction(state, action, configOptions)
        // A stale state gets its sidebar when it is rehydrated.
        if (next === null || next.stale !== false) {
          return next
        }
        // A reset can explicitly put a different instance of the sidebar first.
        if (action.type === 'RESET' && next.routes[0]?.name === configOptions.routeNames[0]) {
          return next
        }
        return withSidebar(next, configOptions, state.routes[0])
      }
      const sidebar = state.routes[0]
      if (sidebar === undefined) {
        return null
      }
      const sidebarOnly = { ...state, index: 0, routes: [sidebar] }
      return stack.getStateForAction(sidebarOnly, StackActions.push(action.payload.name, action.payload.params), configOptions)
    },
  }
}
