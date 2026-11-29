import '@fontsource/barlow/400.css'
import '@fontsource/barlow/500.css'
import '@fontsource/barlow/600.css'
import '@fontsource/barlow-condensed/500.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/azeret-mono/400.css'
import '@fontsource/azeret-mono/500.css'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

// Sem StrictMode: no React 19 a montagem dupla de desenvolvimento faz o Html do drei
// desmontar a sua raiz durante a renderização do R3F (erro no console).
createRoot(document.getElementById('root')!).render(<App />)
