import { useEffect } from 'react'
import { AnimatePresence } from 'motion/react'
import { useStore } from './store/store'
import Header from './panels/Header'
import TriageStack from './panels/TriageStack'
import FleetStatus from './panels/FleetStatus'
import DecisionInspector from './panels/DecisionInspector'
import ComparisonBar from './panels/ComparisonBar'
import MapView from './map/MapView'
import MapOverlays from './components/MapOverlays'
import BootSequence from './components/BootSequence'
import Toast from './components/Toast'
import AlgoScope from './algoscope/AlgoScope'
import AudioDirector from './audio/AudioDirector'
import DispatchLog from './components/DispatchLog'
import Caption from './components/Caption'
import PlaceToolbar from './components/PlaceToolbar'

export default function App() {
  const connect = useStore((s) => s.connect)
  const booted = useStore((s) => s.booted)
  const scope = useStore((s) => s.scope)
  const collapsed = useStore((s) => s.collapsed)

  useEffect(() => {
    connect()
  }, [connect])

  const cols = [
    collapsed.triage ? '34px' : '286px',
    '1fr',
    collapsed.fleet ? '34px' : '264px',
    collapsed.decision ? '34px' : '338px',
  ].join(' ')

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-void fx-scanlines fx-vignette fx-grain">
      <Header />
      <main
        className="flex-1 grid grid-rows-[minmax(0,1fr)] overflow-hidden min-h-0"
        style={{ gridTemplateColumns: cols }}
      >
        <TriageStack />
        <div className="relative overflow-hidden border-x border-hair">
          <MapView />
          <MapOverlays />
          <DispatchLog />
          <PlaceToolbar />
          <Caption />
          <AnimatePresence>{scope && <AlgoScope />}</AnimatePresence>
        </div>
        <FleetStatus />
        <DecisionInspector />
      </main>
      <ComparisonBar />
      <Toast />
      <AudioDirector />
      <AnimatePresence>{!booted && <BootSequence />}</AnimatePresence>
    </div>
  )
}
