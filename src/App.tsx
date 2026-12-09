import { WorkshopShell } from './components/WorkshopShell';
import { CraftProvider } from './engine/store';

export function App() {
  return (
    <CraftProvider>
      <WorkshopShell />
    </CraftProvider>
  );
}

export default App;
