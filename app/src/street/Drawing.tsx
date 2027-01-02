// On a phone every part of a drawing is built one by one, and 20 homes have more than 2,000 parts. So a drawing becomes one
// picture, unless it has words: a picture doesn't know the app's fonts. The graphics chip keeps it, so that it moves smoothly
// and fades as a whole. Only the longest ones, such as the ground, would need too much memory for that.
import { Image } from 'expo-image'
import { memo } from 'react'
import { SvgXml } from 'react-native-svg'

export const Drawing = memo(({ xml, width, height }: { xml: string; width: number; height: number }) => (
  xml.includes('<text') ? <SvgXml xml={xml} width={width} height={height} />
    : <Image source={`data:image/svg+xml;base64,${btoa(xml)}`} contentFit="contain" renderToHardwareTextureAndroid={width < 1000} style={{ width, height }} />
))
