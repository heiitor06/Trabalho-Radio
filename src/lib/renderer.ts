import { WebGLRenderer, type WebGLRendererParameters } from 'three'

/**
 * Renderizador sem a checagem síncrona de shaders: no ANGLE/Direct3D ela só gera avisos de
 * precisão no console e custa desempenho na compilação. Os shaders do projeto são fixos.
 */
export function quietRenderer(params: WebGLRendererParameters) {
  const renderer = new WebGLRenderer(params)
  renderer.debug.checkShaderErrors = false
  return renderer
}
