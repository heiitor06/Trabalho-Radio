const query = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null

/** Falso quando o sistema pede movimento reduzido: câmera corta direto e parallax desliga. */
export const motionAllowed = () => !query?.matches
