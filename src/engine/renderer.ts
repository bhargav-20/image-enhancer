import { Adjustments, Geometry } from './types'
import { VERT, COLOR_FRAG, DETAIL_FRAG } from './shaders'

const COPY_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;
uniform sampler2D u_tex;
void main() { fragColor = texture(u_tex, v_uv); }`

// Before/after wipe: left of the split shows the original, right shows the edit.
const COMPARE_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;
uniform sampler2D u_before;
uniform sampler2D u_after;
uniform float u_split;
void main() {
  vec3 c = v_uv.x < u_split ? texture(u_before, v_uv).rgb : texture(u_after, v_uv).rgb;
  fragColor = vec4(c, 1.0);
}`

const MAX_DIM = 4096 // cap source resolution for perf/memory

interface Fbo {
  fb: WebGLFramebuffer
  tex: WebGLTexture
  w: number
  h: number
}

export interface ChannelStats {
  histR: number[]
  histG: number[]
  histB: number[]
  histL: number[]
  meanR: number
  meanG: number
  meanB: number
  meanL: number
  // percentiles of luminance (0..255)
  p1: number
  p99: number
}

export class Renderer {
  private gl: WebGL2RenderingContext
  private colorProg: WebGLProgram
  private detailProg: WebGLProgram
  private copyProg: WebGLProgram
  private compareProg: WebGLProgram
  private quad: WebGLBuffer
  private srcTex: WebGLTexture | null = null
  private fboA: Fbo | null = null
  private fboB: Fbo | null = null
  private histFbo: Fbo
  private locs = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>()
  private image: HTMLImageElement | ImageBitmap | null = null
  private sourceCanvas: HTMLCanvasElement | null = null
  width = 0
  height = 0

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      preserveDrawingBuffer: true,
      premultipliedAlpha: false,
      antialias: false,
    })
    if (!gl) throw new Error('WebGL2 is not supported in this browser.')
    this.gl = gl

    this.colorProg = this.buildProgram(VERT, COLOR_FRAG)
    this.detailProg = this.buildProgram(VERT, DETAIL_FRAG)
    this.copyProg = this.buildProgram(VERT, COPY_FRAG)
    this.compareProg = this.buildProgram(VERT, COMPARE_FRAG)

    this.quad = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    )

    this.histFbo = this.createFbo(256, 256)
  }

  private buildProgram(vs: string, fs: string): WebGLProgram {
    const gl = this.gl
    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!
      gl.shaderSource(sh, src)
      gl.compileShader(sh)
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        throw new Error('Shader compile error: ' + gl.getShaderInfoLog(sh))
      }
      return sh
    }
    const prog = gl.createProgram()!
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs))
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('Program link error: ' + gl.getProgramInfoLog(prog))
    }
    this.locs.set(prog, new Map())
    return prog
  }

  private uni(prog: WebGLProgram, name: string): WebGLUniformLocation | null {
    const cache = this.locs.get(prog)!
    if (!cache.has(name)) cache.set(name, this.gl.getUniformLocation(prog, name))
    return cache.get(name)!
  }

  private createFbo(w: number, h: number): Fbo {
    const gl = this.gl
    const tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const fb = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { fb, tex, w, h }
  }

  private resizeFbo(fbo: Fbo, w: number, h: number) {
    if (fbo.w === w && fbo.h === h) return
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, fbo.tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    fbo.w = w
    fbo.h = h
  }

  setImage(image: HTMLImageElement | ImageBitmap, geometry: Geometry) {
    this.image = image
    this.applyGeometry(geometry)
  }

  hasImage() {
    return this.srcTex !== null
  }

  /** Current oriented+clamped source pixels — input for AI upscaling. */
  getSourceImageData(): ImageData | null {
    if (!this.sourceCanvas) return null
    const ctx = this.sourceCanvas.getContext('2d')
    if (!ctx) return null
    return ctx.getImageData(0, 0, this.sourceCanvas.width, this.sourceCanvas.height)
  }

  /** Bakes rotate/flip into the source texture via a 2D canvas, then uploads. */
  applyGeometry(geometry: Geometry) {
    if (!this.image) return
    const gl = this.gl
    const iw = 'naturalWidth' in this.image ? this.image.naturalWidth : this.image.width
    const ih = 'naturalHeight' in this.image ? this.image.naturalHeight : this.image.height

    // clamp to MAX_DIM keeping aspect
    let sw = iw
    let sh = ih
    const scale = Math.min(1, MAX_DIM / Math.max(iw, ih))
    sw = Math.round(iw * scale)
    sh = Math.round(ih * scale)

    const rot = ((geometry.rotate % 360) + 360) % 360
    const swap = rot === 90 || rot === 270
    const cw = swap ? sh : sw
    const ch = swap ? sw : sh

    const c = document.createElement('canvas')
    c.width = cw
    c.height = ch
    const ctx = c.getContext('2d')!
    ctx.save()
    ctx.translate(cw / 2, ch / 2)
    ctx.rotate((rot * Math.PI) / 180)
    ctx.scale(geometry.flipH ? -1 : 1, geometry.flipV ? -1 : 1)
    ctx.drawImage(this.image, -sw / 2, -sh / 2, sw, sh)
    ctx.restore()
    this.sourceCanvas = c

    if (!this.srcTex) this.srcTex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.srcTex)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)

    this.width = cw
    this.height = ch
    this.canvas.width = cw
    this.canvas.height = ch

    if (!this.fboA) this.fboA = this.createFbo(cw, ch)
    else this.resizeFbo(this.fboA, cw, ch)
    if (!this.fboB) this.fboB = this.createFbo(cw, ch)
    else this.resizeFbo(this.fboB, cw, ch)
  }

  private bindQuad(prog: WebGLProgram) {
    const gl = this.gl
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    const loc = gl.getAttribLocation(prog, 'a_pos')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  }

  private drawQuad() {
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 6)
  }

  private setColorUniforms(a: Adjustments) {
    const gl = this.gl
    const p = this.colorProg
    gl.uniform1f(this.uni(p, 'u_exposure'), a.exposure)
    gl.uniform1f(this.uni(p, 'u_brightness'), a.brightness)
    gl.uniform1f(this.uni(p, 'u_contrast'), a.contrast)
    gl.uniform1f(this.uni(p, 'u_highlights'), a.highlights)
    gl.uniform1f(this.uni(p, 'u_shadows'), a.shadows)
    gl.uniform1f(this.uni(p, 'u_whites'), a.whites)
    gl.uniform1f(this.uni(p, 'u_blacks'), a.blacks)
    gl.uniform1f(this.uni(p, 'u_saturation'), a.saturation)
    gl.uniform1f(this.uni(p, 'u_vibrance'), a.vibrance)
    gl.uniform1f(this.uni(p, 'u_temperature'), a.temperature)
    gl.uniform1f(this.uni(p, 'u_tint'), a.tint)
    gl.uniform1f(this.uni(p, 'u_hue'), a.hue)
    gl.uniform1f(this.uni(p, 'u_gamma'), a.gamma)
  }

  /** Full render into fboB (the "final" texture). */
  private renderToFinal(a: Adjustments) {
    const gl = this.gl
    if (!this.srcTex || !this.fboA || !this.fboB) return

    // Pass 1: color -> fboA
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboA.fb)
    gl.viewport(0, 0, this.width, this.height)
    this.bindQuad(this.colorProg)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.srcTex)
    gl.uniform1i(this.uni(this.colorProg, 'u_tex'), 0)
    this.setColorUniforms(a)
    this.drawQuad()

    // Pass 2: detail -> fboB
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboB.fb)
    gl.viewport(0, 0, this.width, this.height)
    this.bindQuad(this.detailProg)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.fboA.tex)
    gl.uniform1i(this.uni(this.detailProg, 'u_tex'), 0)
    gl.uniform2f(this.uni(this.detailProg, 'u_texel'), 1 / this.width, 1 / this.height)
    gl.uniform1f(this.uni(this.detailProg, 'u_clarity'), a.clarity)
    gl.uniform1f(this.uni(this.detailProg, 'u_sharpness'), a.sharpness)
    gl.uniform1f(this.uni(this.detailProg, 'u_vignette'), a.vignette)
    gl.uniform1f(this.uni(this.detailProg, 'u_grain'), a.grain)
    gl.uniform1f(this.uni(this.detailProg, 'u_seed'), 0.371)
    this.drawQuad()
  }

  private copyToCanvas(tex: WebGLTexture) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.width, this.height)
    this.bindQuad(this.copyProg)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.uniform1i(this.uni(this.copyProg, 'u_tex'), 0)
    this.drawQuad()
  }

  /** Render the adjusted image. If `showOriginal`, bypass all adjustments. */
  render(a: Adjustments, showOriginal = false) {
    if (!this.srcTex || !this.fboB) return
    if (showOriginal) {
      this.copyToCanvas(this.srcTex)
      return
    }
    this.renderToFinal(a)
    this.copyToCanvas(this.fboB.tex)
  }

  /** Render a before/after wipe: original left of `split` (0..1), edited to the right. */
  renderCompare(a: Adjustments, split: number) {
    const gl = this.gl
    if (!this.srcTex || !this.fboB) return
    this.renderToFinal(a)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.width, this.height)
    this.bindQuad(this.compareProg)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.srcTex)
    gl.uniform1i(this.uni(this.compareProg, 'u_before'), 0)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.fboB.tex)
    gl.uniform1i(this.uni(this.compareProg, 'u_after'), 1)
    gl.uniform1f(this.uni(this.compareProg, 'u_split'), split)
    this.drawQuad()
    gl.activeTexture(gl.TEXTURE0)
  }

  /** Compute channel + luminance histogram/stats from a texture at 256x256. */
  private statsFromTexture(tex: WebGLTexture): ChannelStats {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.histFbo.fb)
    gl.viewport(0, 0, 256, 256)
    this.bindQuad(this.copyProg)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.uniform1i(this.uni(this.copyProg, 'u_tex'), 0)
    this.drawQuad()

    const px = new Uint8Array(256 * 256 * 4)
    gl.readPixels(0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, px)

    const histR = new Array(256).fill(0)
    const histG = new Array(256).fill(0)
    const histB = new Array(256).fill(0)
    const histL = new Array(256).fill(0)
    let sr = 0
    let sg = 0
    let sb = 0
    const n = 256 * 256
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i]
      const g = px[i + 1]
      const b = px[i + 2]
      histR[r]++
      histG[g]++
      histB[b]++
      const l = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)
      histL[l]++
      sr += r
      sg += g
      sb += b
    }
    // luminance percentiles
    let acc = 0
    let p1 = 0
    let p99 = 255
    const lo = n * 0.01
    const hi = n * 0.99
    let foundLo = false
    for (let i = 0; i < 256; i++) {
      acc += histL[i]
      if (!foundLo && acc >= lo) {
        p1 = i
        foundLo = true
      }
      if (acc >= hi) {
        p99 = i
        break
      }
    }
    return {
      histR,
      histG,
      histB,
      histL,
      meanR: sr / n,
      meanG: sg / n,
      meanB: sb / n,
      meanL: (0.2126 * sr + 0.7152 * sg + 0.0722 * sb) / n,
      p1,
      p99,
    }
  }

  /** Render the given adjustments through the full pipeline and return a small
   *  data-URL preview. Accurate to every adjustment (unlike a CSS approximation). */
  makeLookThumb(a: Adjustments, maxDim = 260): string {
    if (!this.fboB) return ''
    this.renderToFinal(a)
    this.copyToCanvas(this.fboB.tex)
    const s = Math.min(1, maxDim / Math.max(this.width, this.height))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(this.width * s))
    c.height = Math.max(1, Math.round(this.height * s))
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(this.canvas, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.8)
  }

  /** Stats of the current adjusted result. Renders offscreen only — never touches the
   *  visible canvas, so it is safe to call while a compare/original view is displayed. */
  getHistogram(a: Adjustments): ChannelStats {
    this.renderToFinal(a)
    return this.statsFromTexture(this.fboB!.tex)
  }

  /** Stats of the unmodified source — used by auto-enhance. */
  getSourceStats(): ChannelStats | null {
    if (!this.srcTex) return null
    return this.statsFromTexture(this.srcTex)
  }

  /** Export the current adjustments to a Blob at up to `maxDim` px on the long edge. */
  async export(
    a: Adjustments,
    format: 'image/png' | 'image/jpeg' | 'image/webp',
    quality: number,
    maxDim: number | null,
  ): Promise<Blob> {
    this.renderToFinal(a)
    this.copyToCanvas(this.fboB!.tex)

    let outW = this.width
    let outH = this.height
    if (maxDim && Math.max(outW, outH) > maxDim) {
      const s = maxDim / Math.max(outW, outH)
      outW = Math.round(outW * s)
      outH = Math.round(outH * s)
    }

    const out = document.createElement('canvas')
    out.width = outW
    out.height = outH
    const ctx = out.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(this.canvas, 0, 0, outW, outH)

    return new Promise((resolve, reject) => {
      out.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Export failed'))),
        format,
        quality,
      )
    })
  }

  dispose() {
    const gl = this.gl
    gl.deleteProgram(this.colorProg)
    gl.deleteProgram(this.detailProg)
    gl.deleteProgram(this.copyProg)
    gl.deleteProgram(this.compareProg)
    gl.deleteBuffer(this.quad)
    if (this.srcTex) gl.deleteTexture(this.srcTex)
    for (const f of [this.fboA, this.fboB, this.histFbo]) {
      if (f) {
        gl.deleteFramebuffer(f.fb)
        gl.deleteTexture(f.tex)
      }
    }
  }
}
