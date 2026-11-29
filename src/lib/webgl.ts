/** O navegador oferece WebGL 2? (sem ele, cabine e laboratório usam a versão plana). */
export function hasWebGL(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}
