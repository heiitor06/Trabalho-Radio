import { useEffect, useState } from 'react'
import { CentralUI, SCREEN_H, SCREEN_W } from './hmi/CentralUI'

/** Sem WebGL: a foto da cabine como fundo e a central em 2D, com tudo funcionando. */
export function FlatCabin({ onOpenLab }: { onOpenLab: () => void }) {
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const fit = () => setScale(Math.min(1, (window.innerHeight - 140) / SCREEN_H, (window.innerWidth - 32) / SCREEN_W))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  return (
    <div className="flat-cabin" style={{ backgroundImage: "url('assets/toro-laboratorio.png')" }}>
      <p className="flat-note">Este navegador não oferece WebGL: a cabine aparece sem profundidade. O rádio e o laboratório funcionam normalmente.</p>
      <div style={{ width: SCREEN_W * scale, height: SCREEN_H * scale }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          <CentralUI onOpenLab={onOpenLab} />
        </div>
      </div>
    </div>
  )
}
