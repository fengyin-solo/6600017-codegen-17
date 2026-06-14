import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { STARS, CONSTELLATIONS } from '../data/stars'
import type { Star } from '../types'

export const useSkyStore = defineStore('sky', () => {
  const viewDate = ref(new Date())
  const zoom = ref(1.0)
  const panX = ref(0)
  const panY = ref(0)
  const showLabels = ref(true)
  const showConstLines = ref(true)
  const showGrid = ref(true)
  const selectedStar = ref<Star | null>(null)
  const searchQuery = ref('')
  const latitude = ref(39.9) // Beijing default

  const localSiderealTime = computed(() => {
    const d = viewDate.value
    const jd = d.getTime() / 86400000 + 2440587.5
    const T = (jd - 2451545.0) / 36525.0
    let lst = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + T * T * (0.000387933 - T / 38710000)
    lst = ((lst % 360) + 360) % 360
    return lst / 15 // convert to hours
  })

  const filteredStars = computed(() => {
    if (!searchQuery.value) return []
    const q = searchQuery.value.toLowerCase()
    return STARS.filter(s => s.name.toLowerCase().includes(q)).slice(0, 5)
  })

  function projectStar(ra: number, dec: number, cx: number, cy: number, scale: number): [number, number] {
    const ha = (localSiderealTime.value - ra) * 15 * Math.PI / 180
    const decRad = dec * Math.PI / 180
    const latRad = latitude.value * Math.PI / 180

    const alt = Math.asin(Math.sin(decRad) * Math.sin(latRad) + Math.cos(decRad) * Math.cos(latRad) * Math.cos(ha))
    const az = Math.atan2(-Math.cos(decRad) * Math.sin(ha), Math.sin(decRad) * Math.cos(latRad) - Math.cos(decRad) * Math.sin(latRad) * Math.cos(ha))

    if (alt < -0.1) return [-999, -999] // below horizon

    const r = (Math.PI / 2 - alt) * scale * 0.45
    const x = cx + panX.value + r * Math.sin(az)
    const y = cy + panY.value - r * Math.cos(az)
    return [x, y]
  }

  function starRadius(mag: number): number {
    return Math.max(1, 5 - mag) * zoom.value
  }

  function spectralColor(spectral: string): string {
    const colors: Record<string, string> = {
      'O': '#9bb0ff', 'B': '#aabfff', 'A': '#cad7ff',
      'F': '#f8f7ff', 'G': '#fff4ea', 'K': '#ffd2a1', 'M': '#ffcc6f'
    }
    return colors[spectral] || '#ffffff'
  }

  function selectStar(x: number, y: number, cx: number, cy: number, scale: number) {
    let closest: Star | null = null
    let minDist = 20
    for (const star of STARS) {
      const [sx, sy] = projectStar(star.ra, star.dec, cx, cy, scale)
      const dist = Math.hypot(sx - x, sy - y)
      if (dist < minDist) { minDist = dist; closest = star }
    }
    selectedStar.value = closest
  }

  interface HorizonMarker {
    label: string
    tickX1: number
    tickY1: number
    tickX2: number
    tickY2: number
    textX: number
    textY: number
    align: CanvasTextAlign
    baseline: CanvasTextBaseline
  }

  function getHorizonMarkers(cx: number, cy: number, scale: number): HorizonMarker[] {
    const hx = cx + panX.value
    const hy = cy + panY.value
    const r = (Math.PI / 2) * scale * 0.45
    const tickLen = 18 * zoom.value
    const textOffset = 12 * zoom.value

    const dirs = [
      { label: '北', az: 0 },
      { label: '东', az: Math.PI / 2 },
      { label: '南', az: Math.PI },
      { label: '西', az: 3 * Math.PI / 2 }
    ]

    return dirs.map(d => {
      const dx = Math.sin(d.az)
      const dy = -Math.cos(d.az)
      const x = hx + r * dx
      const y = hy + r * dy
      const tx1 = x + dx * tickLen * 0.3
      const ty1 = y + dy * tickLen * 0.3
      const tx2 = x + dx * tickLen
      const ty2 = y + dy * tickLen
      const texX = x + dx * (tickLen + textOffset)
      const texY = y + dy * (tickLen + textOffset)
      let align: CanvasTextAlign = 'center'
      let baseline: CanvasTextBaseline = 'middle'
      if (d.az === 0) { baseline = 'bottom' }
      else if (d.az === Math.PI) { baseline = 'top' }
      else if (d.az === Math.PI / 2) { align = 'left' }
      else if (d.az === 3 * Math.PI / 2) { align = 'right' }
      return {
        label: d.label,
        tickX1: tx1, tickY1: ty1, tickX2: tx2, tickY2: ty2,
        textX: texX, textY: texY, align, baseline
      }
    })
  }

  return {
    viewDate, zoom, panX, panY, showLabels, showConstLines, showGrid,
    selectedStar, searchQuery, latitude, localSiderealTime, filteredStars,
    projectStar, starRadius, spectralColor, selectStar, getHorizonMarkers,
    STARS, CONSTELLATIONS
  }
})
