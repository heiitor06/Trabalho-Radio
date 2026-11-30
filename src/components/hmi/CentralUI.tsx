import { ChevronLeft, ChevronRight, LayoutGrid, Mail, Map, Music, Pause, Play, Radio, SkipBack, SkipForward, Volume1, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { play, position, prepare, selectStation, setVolume, toggle, trackDuration } from '../../audio/engine'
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

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

/** Barra de progresso da faixa: posição real da reprodução, atualizada sem re-renderizar o React. */
function TrackProgress() {
  const playing = useRadio((s) => s.playing)
  const station = useRadio((s) => s.station)
  const message = useRadio((s) => s.message)
  const bar = useRef<HTMLDivElement>(null)
  const fill = useRef<HTMLDivElement>(null)
  const elapsed = useRef<HTMLSpanElement>(null)
  const remaining = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let frame = 0
    let last = -1
    const paint = () => {
      const total = trackDuration()
      const now = position()
      const second = Math.floor(now * 4)
      if (total && fill.current) fill.current.style.transform = `scaleX(${now / total})`
      if (second !== last) {
        last = second
        if (elapsed.current) elapsed.current.textContent = clock(now)
        if (remaining.current) remaining.current.textContent = `−${clock(Math.max(0, total - now))}`
        bar.current?.setAttribute('aria-valuenow', String(Math.floor(now)))
        bar.current?.setAttribute('aria-valuetext', `${clock(now)} de ${clock(total)}`)
      }
      if (playing) frame = requestAnimationFrame(paint)
    }
    paint()
    return () => cancelAnimationFrame(frame)
  }, [playing, station])

  return (
    <div className="grid gap-1.5">
      <div ref={bar} role="progressbar" aria-label="Posição na faixa" aria-valuemin={0} aria-valuemax={Math.floor(trackDuration())} className="cp-progress">
        <div ref={fill} className="cp-progress-fill" />
      </div>
      <div className="flex items-baseline justify-between gap-4 text-lg text-ink-3">
        <span ref={elapsed} className="font-mono tabular-nums">0:00</span>
        <p role="status" className="min-w-0 truncate text-ink-2">{message}</p>
        <span ref={remaining} className="font-mono tabular-nums">−0:00</span>
      </div>
    </div>
  )
}

/** Player da estação no estilo "tocando agora" do carro: capa, faixa, progresso e transporte. */
function Player({ onOpenLab }: CentralUIProps) {
  const station = useRadio((s) => s.station)
  const playing = useRadio((s) => s.playing)
  const starting = useRadio((s) => s.starting)
  const volume = useRadio((s) => s.volume)
  const ready = useRadio((s) => s.prep.status === 'ready')
  const set = useRadio((s) => s.set)
  const s = STATIONS[station]
  const track = RadioMusic.tracks[station]
  const other = STATIONS[station === 0 ? 1 : 0]
  const switchStation = () => {
    touchFeedback()
    selectStation(other.id)
  }
  return (
    <div className="flex h-full flex-col gap-4 p-6" style={{ '--station': s.color } as React.CSSProperties}>
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => set({ radioScreen: 'choices' })} className="cp-back">
          <ChevronLeft size={30} aria-hidden="true" /> Estações
        </button>
        <button type="button" disabled={!ready} onClick={onOpenLab} data-lab-opener className="hmi-button h-14 px-5 text-2xl">
          Visualizar Fourier ↗
        </button>
      </div>

      <div className="flex items-center gap-6">
        <img src={track.cover} alt="" width={176} height={176} className="cp-artwork" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold tracking-[0.12em] uppercase" style={{ color: s.color }}>{s.mode} · {s.name}</p>
          <h3 className="mt-1 truncate text-4xl font-bold text-ink">{track.title}</h3>
          <p className="truncate text-2xl text-ink-2">{track.credit}</p>
          <p className="font-cond mt-2 leading-none font-semibold" style={{ color: s.color }}>
            <span className="text-6xl">{s.carrier / 1000}</span>
            <span className="ml-1.5 text-3xl">kHz</span>
          </p>
        </div>
      </div>

      {ready ? <TrackProgress /> : <PrepBar />}

      <div className="flex items-center justify-center gap-10">
        <button type="button" aria-label={`Estação anterior: ${other.name}`} onClick={switchStation} className="cp-transport">
          <SkipBack size={44} fill="currentColor" aria-hidden="true" />
        </button>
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
          {playing ? <Pause size={64} fill="currentColor" aria-hidden="true" /> : <Play size={64} fill="currentColor" aria-hidden="true" className="ml-1.5" />}
        </button>
        <button type="button" aria-label={`Próxima estação: ${other.name}`} onClick={switchStation} className="cp-transport">
          <SkipForward size={44} fill="currentColor" aria-hidden="true" />
        </button>
      </div>

      <TuningDial />

      <div className="mt-auto flex items-center gap-4">
        <Volume1 size={26} aria-hidden="true" className="shrink-0 text-ink-2" />
        <label htmlFor="volume" className="sr-only">Volume</label>
        <input
          id="volume"
          type="range"
          min={0}
          max={100}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          className="range cp-volume w-full"
        />
        <Volume2 size={26} aria-hidden="true" className="shrink-0 text-ink-2" />
        <output htmlFor="volume" className="w-16 text-right font-mono text-xl text-ink-3">{volume}%</output>
      </div>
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
