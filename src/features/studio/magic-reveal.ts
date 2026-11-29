import { AppConfig } from "../../config.ts"
import { CelebrationColors, Ink, RainbowColors } from "../../constants/brand.ts"

const StarPath = "M0-10l2.4 5.6 6.1.5-4.6 4 1.4 6-5.3-3.2-5.3 3.2 1.4-6-4.6-4 6.1-.5z"
const SvgNs = "http://www.w3.org/2000/svg"

const svgElement = (name: string, attributes: Record<string, string>): SVGElement => {
  const element = document.createElementNS(SvgNs, name)
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, value)
  }
  return element
}

const rainbow = (): ReadonlyArray<SVGElement> =>
  RainbowColors.map((color, index) => {
    const radius = 44 - index * 4
    return svgElement("path", {
      class:
        "fill-none stroke-[3.6] [stroke-linecap:round] [stroke-dasharray:1] [stroke-dashoffset:1] [animation:reveal-arc_0.9s_ease-out_both,reveal-fade_0.6s_ease-in_forwards]",
      d: `M ${50 - radius} 78 A ${radius} ${radius} 0 0 1 ${50 + radius} 78`,
      stroke: color,
      pathLength: "1",
      style: `animation-delay: ${index * 90}ms, ${AppConfig.reveal.durationMs - 700}ms`
    })
  })

const star = (): SVGElement => {
  const group = svgElement("g", {
    transform: `translate(${(6 + Math.random() * 88).toFixed(1)} ${(6 + Math.random() * 88).toFixed(1)}) scale(${(0.35 + Math.random() * 0.4).toFixed(2)})`
  })
  group.append(
    svgElement("path", {
      class:
        "stroke-[1.4] [stroke-linejoin:round] [transform-box:fill-box] origin-center opacity-0 animate-reveal-star",
      d: StarPath,
      fill: CelebrationColors[Math.floor(Math.random() * CelebrationColors.length)] ?? CelebrationColors[0],
      stroke: Ink,
      style: `animation-delay: ${Math.round(250 + Math.random() * 1300)}ms`
    })
  )
  return group
}

export const magicReveal = (target: Element | null): void => {
  if (target === null || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return
  }
  const box = target.getBoundingClientRect()
  const layer = document.createElement("div")
  layer.className = "fixed z-99 overflow-hidden rounded-[20px] pointer-events-none"
  Object.assign(layer.style, {
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`
  })
  const shine = document.createElement("div")
  shine.className =
    "absolute -inset-1/2 bg-[linear-gradient(115deg,transparent_42%,rgb(255_255_255/0.8)_50%,transparent_58%)] animate-reveal-shine"
  const art = svgElement("svg", { class: "absolute inset-0 size-full", viewBox: "0 0 100 100", "aria-hidden": "true" })
  art.append(...rainbow(), ...Array.from({ length: AppConfig.reveal.stars }, star))
  layer.append(shine, art)
  document.body.append(layer)
  setTimeout(() => layer.remove(), AppConfig.reveal.durationMs)
}
