import type { MouseEvent } from 'react'
import './slider.css'
import type { RangeProps, SliderProps } from './Slider'

// The browser's own control: the keyboard, touch and screen readers work by themselves.
export const Slider = ({ value, max, label, text, bare, onChange }: SliderProps) => (
  <input type="range" min={0} max={max} value={value} aria-label={label} aria-valuetext={text}
    className={bare ? 'slider bare' : 'slider'} onChange={(event) => onChange(+event.target.value)} />
)

const HANDLE = 44 // as wide as a finger. Only the middle of it is drawn, see slider.css

// Two of them on top of each other. The handle that still has space to move lies above the other one, and a tap on the track
// moves the closer one. The track is an element of its own, because the end of a drag would count as a tap around it.
export const RangeSlider = ({ low, high, min, max, step, ends, label, text, onChange }: RangeProps) => {
  const input = { type: 'range', className: 'slider both', min, max, step }, lower = ends !== 'high', upper = ends !== 'low'
  function tap({ currentTarget, clientX }: MouseEvent<HTMLDivElement>) {
    const { left, width } = currentTarget.getBoundingClientRect(), share = (clientX - left - HANDLE / 2) / (width - HANDLE)
    const value = Math.max(min, Math.min(max, min + Math.round((share * (max - min)) / step) * step))
    if (lower && (!upper || value < (low + high) / 2)) onChange(value, high)
    else onChange(low, value)
  }
  return (
    <div className="both">
      <div className="track" onClick={tap} />
      {lower && <input {...input} value={low} aria-label={`${label}, at least`} aria-valuetext={text(low)} style={{ zIndex: low > (min + max) / 2 ? 1 : 0 }} onChange={(event) => onChange(Math.min(+event.target.value, high), high)} />}
      {upper && <input {...input} value={high} aria-label={`${label}, at most`} aria-valuetext={text(high)} onChange={(event) => onChange(low, Math.max(+event.target.value, low))} />}
    </div>
  )
}
