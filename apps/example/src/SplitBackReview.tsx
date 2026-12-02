import { useLayoutEffect, useRef } from 'react'
import { NavigationContainer, createSplitNavigator } from 'nitro-ui-navigation'
import { Text } from './Text'

type Routes = { Sidebar: undefined; Document: undefined; Edit: undefined; ConfirmDiscard: undefined }
const Split = createSplitNavigator<Routes>()

function Screen({ route }: { route: { name: string } }) {
  return <Text>{'BODY - ' + route.name}</Text>
}

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  const backAttempts = useRef(0)
  return (
    <NavigationContainer
      initialState={{ index: 2, routes: [{ name: 'Sidebar' }, { name: 'Document' }, { name: 'Edit' }] }}
      onStateChange={(state) => {
        if (state === undefined) return
        const focused = state.routes[state.index]
        console.log('PR907 React focused: ' + focused?.name)
      }}
    >
      <Split.Navigator collapsed>
        <Split.Screen name="Sidebar" component={Screen} />
        <Split.Screen name="Document" component={Screen} />
        <Split.Screen
          name="Edit"
          component={Screen}
          listeners={({ navigation }) => ({
            beforeRemove: (event) => {
              event.preventDefault()
              backAttempts.current++
              console.log('PR907 Edit guarded Back ' + backAttempts.current)
              if (backAttempts.current === 2) navigation.push('ConfirmDiscard')
            },
          })}
        />
        <Split.Screen name="ConfirmDiscard" component={Screen} />
      </Split.Navigator>
    </NavigationContainer>
  )
}
