import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { NavigationContainer, createSplitNavigator, useNavigation, useSplitView, type SplitNavigationProp } from 'nitro-ui-navigation'
import { TapGestureRecognizer, View } from 'nitro-ui-renderer'
import { Text } from './Text'

type Routes = { Sidebar: undefined; Document: undefined; Edit: undefined; ConfirmDiscard: undefined; ConfirmWithInspector: undefined }
const Split = createSplitNavigator<Routes>()

function Screen({ route }: { route: { name: string } }) {
  return <Text>{'BODY - ' + route.name}</Text>
}

function Action({ label, onTap }: { label: string; onTap: () => void }) {
  const tap = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = onTap
    return gesture
  }, [onTap])
  return <Text layout={{ padding: 18 }} gestureRecognizers={[tap]}>{label}</Text>
}

function EditScreen() {
  const { showInspector } = useSplitView()
  return (
    <View layout={{ flex: 1 }}>
      <Text>BODY - Edit</Text>
      <Action label="Open inspector" onTap={showInspector} />
    </View>
  )
}

function ConfirmScreen({ route }: { route: { name: string } }) {
  const { showInspector } = useSplitView()
  const navigation = useNavigation<SplitNavigationProp<Routes>>()
  function finish() {
    showInspector()
    navigation.goBack()
  }
  return (
    <View layout={{ flex: 1 }}>
      <Text>{'BODY - ' + route.name}</Text>
      {route.name === 'ConfirmDiscard' && (
        <Action label="Use confirmation with an inspector" onTap={() => navigation.replace('ConfirmWithInspector')} />
      )}
      <Action label="Request inspector and go back" onTap={finish} />
    </View>
  )
}

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  const backAttempts = useRef(0)
  const [enabled, setEnabled] = useState(true)
  const inspector = enabled && <Action label="Disable inspector" onTap={() => setEnabled(false)} />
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
          component={EditScreen}
          options={{ inspector, inspectorTitle: 'Inspector details' }}
          listeners={({ navigation }) => ({
            beforeRemove: (event) => {
              event.preventDefault()
              backAttempts.current++
              console.log('PR907 Edit guarded Back ' + backAttempts.current)
              if (backAttempts.current === 2) navigation.push('ConfirmDiscard')
            },
          })}
        />
        <Split.Screen name="ConfirmDiscard" component={ConfirmScreen} />
        <Split.Screen
          name="ConfirmWithInspector"
          component={ConfirmScreen}
          options={{ inspector: <Text>Confirmation inspector body</Text>, inspectorTitle: 'Confirmation details' }}
        />
      </Split.Navigator>
    </NavigationContainer>
  )
}
