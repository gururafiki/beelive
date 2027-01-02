import RNSlider from '@react-native-community/slider'
import { View } from 'react-native'

// The same handle as on the website. Without this, Android draws a small dot.
const HANDLE = { thumbImage: require('../../assets/handle.png'), thumbSize: 32 }

// "bare" shows no handle, because something else moves along, such as a train.
export type SliderProps = { value: number; max: number; label: string; text: string; bare?: boolean; onChange: (value: number) => void }

export const Slider = ({ value, max, label, text, bare, onChange }: SliderProps) => (
  <RNSlider style={{ height: 44, opacity: bare ? 0.011 : 1 }} minimumValue={0} maximumValue={max} step={1} value={value} onValueChange={onChange}
    {...HANDLE} minimumTrackTintColor="#0f4c43" maximumTrackTintColor="#dde7e3" accessibilityLabel={label} accessibilityValue={{ text }} />
)

// From where to where, or only one of the two. Phones have no control with two handles, so each end gets its own.
export type RangeProps = { low: number; high: number; min: number; max: number; step: number; ends: 'low' | 'high' | 'both'; label: string; text: (value: number) => string; onChange: (low: number, high: number) => void }

export const RangeSlider = ({ low, high, min, max, step, ends, label, text, onChange }: RangeProps) => {
  const both = { style: { height: 44 }, minimumValue: min, maximumValue: max, step, ...HANDLE }
  return (
    <View>
      {ends !== 'high' && <RNSlider {...both} value={low} upperLimit={high} onValueChange={(value) => onChange(value, high)} accessibilityLabel={`${label}, at least`} accessibilityValue={{ text: text(low) }} minimumTrackTintColor="#dde7e3" maximumTrackTintColor="#0f4c43" />}
      {ends !== 'low' && <RNSlider {...both} value={high} lowerLimit={low} onValueChange={(value) => onChange(low, value)} accessibilityLabel={`${label}, at most`} accessibilityValue={{ text: text(high) }} minimumTrackTintColor="#0f4c43" maximumTrackTintColor="#dde7e3" />}
    </View>
  )
}
