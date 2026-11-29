import { ChevronLeft, ChevronRight, LayoutGrid, Mail, Map, Music, Pause, Play, Radio, Volume2 } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { play, prepare, selectStation, setVolume, toggle } from '../../audio/engine'
import { RadioMusic } from '../../dsp/music'
import { touchFeedback } from '../../lib/feedback'
import { STATIONS, type StationId } from '../../lib/stations'
import { useRadio, type AppId } from '../../store/radioStore'
import { TuningDial } from './TuningDial'

// Mesma proporção da tela da foto (166 × 227 px).
export const SCREEN_W = 680
export const SCREEN_H = 930

interface CentralUIProps {
  onOpenLab: () => void
}

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(id)
  }, [])
  return <time className="font-cond text-2xl font-semibold text-ink">{now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time>
}

const APPS: { id: AppId; label: string; icon: ReactNode; tint: string }[] = [
  { id: 'radio', label: 'Rádio', icon: <Radio size={30} aria-hidden="true" />, tint: '#d78912' },
  { id: 'musica', label: 'Música', icon: <Music size={30} aria-hidden="true" />, tint: '#e86a8a' },
  { id: 'gps', label: 'GPS', icon: <Map size={30} aria-hidden="true" />, tint: '#5fd39a' },
  { id: 'email', label: 'E-mail', icon: <Mail size={30} aria-hidden="true" />, tint: '#7aa7ff' },
]

function Dock() {
  const app = useRadio((s) => s.app)
  const openApp = useRadio((s) => s.openApp)
  return (
    <nav aria-label="Atalhos da central" className="flex w-[104px] shrink-0 flex-col items-center gap-3 border-r border-white/8 bg-black/30 py-6">
      <Clock />
      <div className="mt-6 flex flex-col gap-3">
        {APPS.slice(0, 3).map((a) => (
          <button
            key={a.id}
            type="button"
            aria-label={a.label}
            aria-current={app === a.id ? 'page' : undefined}
            onClick={() => {
              touchFeedback()
              openApp(a.id)
            }}
            className="dock-button"
            style={{ '--tint': a.tint } as React.CSSProperties}
          >
            {a.icon}
          </button>
        ))}
      </div>
      <button type="button" aria-label="Menu de aplicativos" onClick={() => openApp('home')} className="dock-button mt-auto" style={{ '--tint': '#b4bec7' } as React.CSSProperties}>
        <LayoutGrid size={28} aria-hidden="true" />
      </button>
    </nav>
  )
}

function Home() {
  const openApp = useRadio((s) => s.openApp)
  const station = useRadio((s) => s.station)
  const playing = useRadio((s) => s.playing)
  return (
    <div className="flex h-full flex-col gap-8 p-8">
      <h2 className="font-cond text-5xl font-semibold text-ink">Aplicativos</h2>
      <div className="grid grid-cols-2 gap-5">
        {APPS.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => {
              touchFeedback()
              openApp(a.id)
            }}
            className="hmi-button app-tile"
            style={{ '--tint': a.tint } as React.CSSProperties}
          >
            <span className="app-icon">{a.icon}</span>
            <span className="text-2xl font-semibold">{a.label}</span>
          </button>
        ))}
      </div>
      <button type="button" onClick={() => openApp('radio')} className="hmi-button mt-auto justify-between gap-4 px-6 py-5 text-left">
        <span className="flex items-center gap-4">
          <span className="app-icon" style={{ '--tint': STATIONS[station].color } as React.CSSProperties}>
            <Radio size={26} aria-hidden="true" />
          </span>
          <span>
            <small className="block text-lg text-ink-3">{playing ? 'Tocando agora' : 'Última sintonia'}</small>
            <strong className="text-2xl">{playing ? RadioMusic.tracks[station].title : STATIONS[station].name}</strong>
          </span>
        </span>
        <ChevronRight size={24} aria-hidden="true" />
      </button>
    </div>
  )
}

function RadioChoices() {
  const set = useRadio((s) => s.set)
  const choose = (id: StationId) => {
    touchFeedback()
    selectStation(id)
    set({ radioScreen: 'player' })
    void prepare()
  }
  return (
    <div className="flex h-full flex-col gap-6 p-8">
      <div>
        <h2 className="font-cond text-5xl font-semibold text-ink">Rádio</h2>
        <p className="mt-1 text-2xl text-ink-2">Escolha uma estação</p>
      </div>
      {[STATIONS[1], STATIONS[0]].map((s) => {
        const track = RadioMusic.tracks[s.id]
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => choose(s.id)}
            className="hmi-button station-card"
            style={{ '--station': s.color } as React.CSSProperties}
          >
            <img src={track.cover} alt="" width={96} height={96} className="size-24 rounded-lg object-cover" />
            <span className="flex-1 text-left">
              <strong className="font-cond block text-4xl font-semibold" style={{ color: s.color }}>{s.mode} · {s.carrier / 1000} kHz</strong>
              <b className="block text-2xl text-ink">{s.name}</b>
              <small className="text-xl text-ink-2">{track.title}</small>
            </span>
            <ChevronRight size={28} aria-hidden="true" />
          </button>
        )
      })}
    </div>
  )
}

function PrepBar() {
  const prep = useRadio((s) => s.prep)
  if (prep.status === 'ready') return null
  const fraction = prep.total ? prep.done / prep.total : 0
  return (
    <div className="grid gap-2" role="status">
      <div className="flex justify-between gap-3 text-lg text-ink-2">
        <span>{prep.status === 'error' ? 'Falha ao preparar as estações' : 'Preparando as estações (FFT, filtro, demodulação)'}</span>
        <span className="font-mono">{prep.done} de {prep.total}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-ink transition-[width] duration-300" style={{ width: `${fraction * 100}%` }} />
      </div>
    </div>
  )
}

function Player({ onOpenLab }: CentralUIProps) {
  const station = useRadio((s) => s.station)
  const playing = useRadio((s) => s.playing)
  const starting = useRadio((s) => s.starting)
  const volume = useRadio((s) => s.volume)
  const message = useRadio((s) => s.message)
  const ready = useRadio((s) => s.prep.status === 'ready')
  const set = useRadio((s) => s.set)
  const s = STATIONS[station]
  const track = RadioMusic.tracks[station]
  return (
    <div className="flex h-full flex-col gap-5 p-7" style={{ '--station': s.color } as React.CSSProperties}>
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => set({ radioScreen: 'choices' })} className="hmi-button h-14 gap-1 pr-5 pl-3 text-2xl">
          <ChevronLeft size={22} aria-hidden="true" /> Estações
        </button>
        <button type="button" disabled={!ready} onClick={onOpenLab} data-lab-opener className="hmi-button h-14 px-5 text-2xl">
          Visualizar Fourier ↗
        </button>
      </div>

      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xl font-semibold tracking-[0.12em] text-ink-2 uppercase">{s.mode} · {s.name}</p>
          <p className="font-cond leading-none font-semibold" style={{ color: s.color }}>
            <span className="text-[120px]">{s.carrier / 1000}</span>
            <span className="ml-2 text-4xl">kHz</span>
          </p>
        </div>
        <button
          type="button"
          aria-label={playing ? 'Pausar' : 'Ouvir estação'}
          disabled={starting}
          onClick={() => {
            touchFeedback()
            if (!ready && !playing) void play()
            else toggle()
          }}
          className="play-button"
        >
          {playing ? <Pause size={44} aria-hidden="true" /> : <Play size={44} aria-hidden="true" className="ml-1" />}
        </button>
      </div>

      <div className="flex items-center gap-4 rounded-xl border border-white/8 bg-white/4 p-3">
        <img src={track.cover} alt="" width={64} height={64} className="size-16 rounded-lg object-cover" />
        <div className="min-w-0">
          <h3 className="truncate text-3xl font-semibold text-ink">{track.title}</h3>
          <p className="truncate text-2xl text-ink-2">{track.credit} · {track.instrument}</p>
        </div>
      </div>

      <TuningDial />

      <PrepBar />

      <div className="mt-auto flex items-center gap-4">
        <Volume2 size={26} aria-hidden="true" className="shrink-0 text-ink-2" />
        <label htmlFor="volume" className="sr-only">Volume</label>
        <input
          id="volume"
          type="range"
          min={0}
          max={100}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          className="range w-full"
        />
        <output htmlFor="volume" className="w-20 text-right font-mono text-xl text-ink-2">{volume}%</output>
      </div>
      <p role="status" className="min-h-8 text-2xl text-ink-2">{message}</p>
    </div>
  )
}

function ExtraApp({ app }: { app: AppId }) {
  if (app === 'gps') {
    return (
      <div className="flex h-full flex-col gap-4 p-8">
        <h2 className="font-cond text-5xl font-semibold text-ink">Brasil</h2>
        <img src="assets/brasil.svg" alt="Contorno do Brasil" width={480} height={480} className="gps-map mx-auto h-auto max-h-[620px] w-auto" />
        <p className="text-xl text-ink-2">Mapa demonstrativo · IBGE</p>
      </div>
    )
  }
  const content = app === 'email' ? ['Caixa de entrada', 'Nenhuma mensagem.'] : ['Música', 'Sua biblioteca está vazia.']
  return (
    <div className="flex h-full flex-col gap-4 p-8">
      <h2 className="font-cond text-5xl font-semibold text-ink">{content[0]}</h2>
      <p className="text-2xl text-ink-2">{content[1]}</p>
    </div>
  )
}

/** Sistema da central multimídia (680 × 930 px de CSS, presos à tela 3D). */
export function CentralUI({ onOpenLab }: CentralUIProps) {
  const app = useRadio((s) => s.app)
  const radioScreen = useRadio((s) => s.radioScreen)
  const station = useRadio((s) => s.station)
  return (
    <div className="central" style={{ width: SCREEN_W, height: SCREEN_H, '--station': STATIONS[station].color } as React.CSSProperties}>
      <Dock />
      <main className="relative min-w-0 flex-1">
        {app === 'home' ? (
          <div className="absolute top-6 right-7 text-lg font-semibold tracking-[0.3em] text-ink-3" translate="no">
            TORO
          </div>
        ) : null}
        {app === 'home' ? <Home /> : null}
        {app === 'radio' ? (radioScreen === 'choices' ? <RadioChoices /> : <Player onOpenLab={onOpenLab} />) : null}
        {app !== 'home' && app !== 'radio' ? <ExtraApp app={app} /> : null}
      </main>
      <div className="screen-glare" aria-hidden="true" />
    </div>
  )
}
