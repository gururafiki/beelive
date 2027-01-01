// The Neighborhood picture: it stays on top of every screen and changes with every choice.
import { memo, useEffect, useRef, useState } from 'react'
import { Platform, Pressable, View } from 'react-native'
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated'
import { Drawing } from './Drawing'
import { street, type Frame, type Picture, type Thing } from './rules'
import { drawings, svg } from './svg'

const SHARP = Platform.OS === 'web' ? 1 : 1.75 // phones draw everything at the largest size and make it smaller, so that it stays sharp
const START = { position: 'absolute', left: 0, top: 0, transformOrigin: [0, 0, 0] } as const
const CALM = cubicBezier(0.3, 0.85, 0.3, 1)
// How long moving and fading take, and from how far away something comes
const COMES = {
  pop: { time: [600, 200], curve: cubicBezier(0.34, 1.4, 0.64, 1), from: 0 },
  fade: { time: [600, 500], curve: CALM, from: 0 },
  drive: { time: [1200, 1200], curve: 'ease-in', from: 520 },
  ride: { time: [1500, 300], curve: cubicBezier(0.2, 0.7, 0.2, 1), from: -640 },
  stays: { time: [600, 0], curve: CALM, from: 0 },
}
const transition = (time: number | readonly number[], curve: any = CALM) =>
  ({ transitionProperty: ['transform', 'opacity'], transitionDuration: time, transitionTimingFunction: curve }) as any

type Props = Frame & {
  picture: Picture
  height: number
  late?: number // 0 is noon, 1 is sunset, and after that the moon comes out
  night?: boolean // it is dark outside
  party?: boolean // flags across the street
  sun: [x: number, y: number]
  onPress?: (wish: string) => void
}

export function Street({ picture, height, late = 0, night = false, party = false, sun: [x, y], onPress, ...frame }: Props) {
  const { far, near, camera, behind } = street(picture, frame), still = useReducedMotion(), dark = night || late > 1
  const place = ({ x, y, scale }: typeof camera) => [START, transition(still ? 0 : 800), { transform: [{ translateX: x }, { translateY: y }, { scale }] }]
  const layer = (things: Thing[]) => <Things things={things} bedrooms={picture.bedrooms} night={night} still={still} onPress={onPress} />
  return (
    <View role="img" aria-label="Your Neighborhood picture" className="absolute inset-x-0 top-0 overflow-hidden bg-[#DDF1F2]" style={{ height }}>
      <Sky on className="from-[#8FD0E6] via-[#DDF1F2] via-60% to-[#FFF4DF]" />
      <Sky on={late > 0 && !night ? Math.min(1, late) : 0} className="from-[#8FA6CF] via-[#F3B995] via-50% to-[#FFE2B3]" />
      <Sky on={dark} className="from-[#22345A] via-[#3F5084] via-50% to-[#8E8FB5]" />
      <Animated.View className="absolute size-9 rounded-full" style={[transition(still ? 0 : 800), { left: -18, top: -18, backgroundColor: late > 0.3 ? '#FFD98F' : '#FFF0C2', opacity: dark ? 0 : 1, transform: [{ translateX: x }, { translateY: y + late * 66 }] }]} />
      <Animated.View className="absolute inset-0" style={[transition(still ? 0 : 900), { opacity: dark ? 1 : 0 }]}>
        <Still name="moon" x={x - 15} y={y - 15} scale={1.25} />
        {[[0.08, 0.3], [0.22, 0.44], [0.44, 0.32], [0.5, 0.9], [0.7, 0.42], [0.93, 0.34]].map(([a, b]) => <View key={a} className="absolute size-[3px] rounded-full bg-[#FFF0C2]" style={{ left: frame.width * a, top: y * b }} />)}
      </Animated.View>
      <Animated.View className="absolute inset-0" style={[transition(still ? 0 : 900), { opacity: dark ? 0.12 : 1, animationName: still ? undefined : DRIFT, animationDuration: '70s', animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'linear' } as any]}>
        <Still name="cloud" x={frame.width * 0.18} y={y * 0.7} />
        <Still name="cloud" x={frame.width * 0.6} y={y * 0.4} />
      </Animated.View>
      <Animated.View style={place(behind)}>{layer(far)}</Animated.View>
      <Animated.View style={place(camera)}>{layer(near)}</Animated.View>
      <Animated.View className="absolute inset-x-0 top-0 flex-row" style={[transition(still ? 0 : 700, COMES.pop.curve), { pointerEvents: 'none', transform: [{ translateY: party ? 0 : -y * 0.55 - 50 }] }]}>
        {Array.from({ length: Math.ceil(frame.width / 248) }, (_, n) => <Still key={n} name="party" x={n * 248} y={y * 0.55} />)}
      </Animated.View>
    </View>
  )
}

const DRIFT = { from: { transform: [{ translateX: 0 }] }, to: { transform: [{ translateX: 46 }] } }
const Sky = ({ on, className }: { on: boolean | number; className: string }) =>
  <Animated.View className={`absolute inset-0 bg-gradient-to-b ${className}`} style={[transition(900), { opacity: Number(on) }]} />
const Still = ({ name, x, y, scale = 1 }: { name: string; x: number; y: number; scale?: number }) => {
  const [left, top, width, height] = drawings[name].box.map((n) => n * scale)
  return <View className="absolute" style={{ left: x + left, top: y + top }}><Drawing xml={svg(name, scale)} width={width} height={height} /></View>
}

// Things that are gone stay in memory, so that they can leave the way they came.
function Things({ things, still, ...rest }: { things: Thing[]; still: boolean; bedrooms: number; night: boolean; onPress?: (wish: string) => void }) {
  const memory = useRef(new Map<string, Thing>()), first = !memory.current.size, now = new Set(things.map(({ id }) => id))
  for (const thing of things) memory.current.set(thing.id, thing)
  return [...memory.current.values()].map((thing) => <One key={thing.id} {...thing} here={now.has(thing.id)} first={first} still={still} {...rest} />)
}

type OneProps = Thing & { here: boolean; first: boolean; still: boolean; bedrooms: number; night: boolean; onPress?: (wish: string) => void }
const One = memo(({ drawing, x, y, scale, layer, comes, text, wish, here, first, still, bedrooms, night, onPress }: OneProps) => {
  const [came, setCame] = useState(first) // a new thing starts out of sight, and comes in right after
  useEffect(() => setCame(true), [])
  const { time, curve, from } = COMES[comes], [left, top, width, height] = drawings[drawing].box, seen = here && came, hidden = !seen && comes === 'pop'
  const body = <Drawing xml={svg(drawing, SHARP, bedrooms, text, night)} width={width * SHARP} height={height * SHARP} />
  return (
    <Animated.View
      style={[START, transition(still ? 0 : time, curve), {
        zIndex: layer, opacity: seen ? 1 : 0, pointerEvents: seen && wish && onPress ? 'auto' : 'none',
        // Popping up means growing out of the ground
        transform: [
          { translateX: x + (hidden ? left + width / 2 : left) * scale + (seen ? 0 : from) },
          { translateY: y + (hidden ? top + height : top) * scale },
          { scale: hidden ? 0.01 : scale / SHARP },
        ],
      }]}>
      {wish && onPress ? <Pressable onPress={() => onPress(wish)} tabIndex={-1} aria-hidden>{body}</Pressable> : body}
    </Animated.View>
  )
}, (a, b) => JSON.stringify(a) === JSON.stringify(b) && !!a.onPress === !!b.onPress)
