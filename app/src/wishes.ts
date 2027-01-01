// The wishes with a picture of their own: their name, what stands on their tile, and what we say about an area.
// All the others come from the catalogue alone.
import type { LucideIcon } from 'lucide-react-native'
import Award from 'lucide-react-native/icons/award'
import Baby from 'lucide-react-native/icons/baby'
import Beer from 'lucide-react-native/icons/beer'
import Chart from 'lucide-react-native/icons/chart-column'
import Coffee from 'lucide-react-native/icons/coffee'
import Construction from 'lucide-react-native/icons/construction'
import Dumbbell from 'lucide-react-native/icons/dumbbell'
import Flower from 'lucide-react-native/icons/flower-2'
import Globe from 'lucide-react-native/icons/globe'
import Graduation from 'lucide-react-native/icons/graduation-cap'
import Heart from 'lucide-react-native/icons/heart'
import House from 'lucide-react-native/icons/house'
import Key from 'lucide-react-native/icons/key-round'
import Landmark from 'lucide-react-native/icons/landmark'
import Library from 'lucide-react-native/icons/library'
import Pin from 'lucide-react-native/icons/map-pin'
import Moon from 'lucide-react-native/icons/moon'
import Pound from 'lucide-react-native/icons/pound-sterling'
import School from 'lucide-react-native/icons/school'
import Shield from 'lucide-react-native/icons/shield-check'
import Basket from 'lucide-react-native/icons/shopping-basket'
import Signpost from 'lucide-react-native/icons/signpost'
import Stethoscope from 'lucide-react-native/icons/stethoscope'
import Toys from 'lucide-react-native/icons/toy-brick'
import Train from 'lucide-react-native/icons/train-front'
import Tunnel from 'lucide-react-native/icons/train-front-tunnel'
import Tree from 'lucide-react-native/icons/tree-deciduous'
import Pine from 'lucide-react-native/icons/tree-pine'
import Trending from 'lucide-react-native/icons/trending-up'
import Users from 'lucide-react-native/icons/users'
import Waves from 'lucide-react-native/icons/waves'
import Wind from 'lucide-react-native/icons/wind'
import { data } from './data'
import type { Placed } from './street/svg'

type Drawn = {
  name: string
  icon: LucideIcon
  tile: Placed[] // on a field of 110 x 72
  says: string // % is the number of the area, and # how many you wanted
  good: string // if the area has it
  bad: string // and if not
  gain: string // "Would you pay £20,000 more for …?"
  goesWith: string[]
}

export const DRAWN: Record<string, Drawn> = {
  park: { name: 'Park nearby', icon: Tree, tile: [['park1', 4, 66, 1]], says: '% of 100 homes have a park within 500 m', good: 'A park close to most homes', bad: 'Fewer parks than you want', gain: 'more parks', goesWith: ['playgrounds', 'woods', 'water'] },
  quiet: { name: 'Quiet streets', icon: Moon, tile: [['lamp', 92, 66, 0.8], ['cat', 22, 66, 1.5], ['zz', 62, 42, 1.3]], says: '% of 100 homes are away from traffic noise', good: 'Quiet streets', bad: 'Busier streets than you want', gain: 'quieter streets', goesWith: ['closes', 'crime', 'clean_air'] },
  outstanding_primary: { name: 'Outstanding primary', icon: Graduation, tile: [['school', 27, 66, 0.66]], says: '% of 100 homes have # within 1 km', good: 'Outstanding primary nearby', bad: 'No outstanding primary close by', gain: 'an outstanding primary', goesWith: ['outstanding_secondary', 'grammar_schools', 'nurseries'] },
  primary_results: { name: 'Good primary results', icon: Chart, tile: [['kids', 14, 66, 1.05], ['medal', 78, 10, 1.15]], says: '% of 100 children reach the expected level at age 11', good: 'Good primary results', bad: 'Lower primary results', gain: 'better school results', goesWith: ['outstanding_secondary', 'grammar_schools', 'nurseries'] },
  change: { name: 'Prices not falling', icon: Trending, tile: [['semi_edwardian', 8, 66, 0.5], ['up', 62, 46, 1.05]], says: '', good: 'Prices are not falling', bad: 'Prices are falling', gain: 'prices that hold up', goesWith: ['period_homes', 'owned', 'proud'] },
  cafes_restaurants: { name: 'Cafés and restaurants', icon: Coffee, tile: [['cafe0', 4, 66, 0.8], ['cafe1', 56, 66, 0.8]], says: '% of 100 homes have # within 1 km', good: 'Cafés close by', bad: 'Fewer cafés than you want', gain: 'more cafés', goesWith: ['pubs', 'supermarkets', 'libraries'] },
  stations: { name: 'Train or Tube station', icon: Train, tile: [['station', 23, 66, 0.88]], says: '% of 100 homes have # within 1 km', good: 'A station close by', bad: 'No station close to most homes', gain: 'a station close by', goesWith: ['tube', 'supermarkets', 'cafes_restaurants'] },
  woods: { name: 'Woods', icon: Pine, tile: [['pines', 55, 66, 1]], says: '% of 100 homes have a wood within 500 m', good: 'Woods close by', bad: 'No woods close to most homes', gain: 'woods close by', goesWith: ['park', 'water', 'clean_air'] },
  playgrounds: { name: 'Playgrounds', icon: Toys, tile: [['playground', 11, 66, 1]], says: '% of 100 homes have # within 500 m', good: 'Playground close by', bad: 'Fewer playgrounds than you want', gain: 'more playgrounds', goesWith: ['park', 'nurseries', 'outstanding_primary'] },
  gardens: { name: 'Private gardens', icon: Flower, tile: [['garden', 19, 66, 1]], says: '% of 100 points for private gardens', good: 'Homes with gardens', bad: 'Smaller gardens than you want', gain: 'bigger gardens', goesWith: ['park', 'quiet', 'owned'] },
  water: { name: 'River, canal or lake', icon: Waves, tile: [['pond', 3, 64, 1]], says: '% of 100 homes are within 500 m of water', good: 'Water close by', bad: 'No water close to most homes', gain: 'water close by', goesWith: ['park', 'woods', 'pubs'] },
  crime: { name: 'Little crime', icon: Shield, tile: [['lamp', 84, 66, 0.8], ['bike', 26, 66, 1.25]], says: '% crimes a year per 1,000 residents', good: 'Little crime', bad: 'More crime than you want', gain: 'less crime', goesWith: ['quiet', 'closes', 'proud'] },
  supermarkets: { name: 'Supermarkets', icon: Basket, tile: [['market', 16, 66, 1]], says: '% of 100 homes have # within 1 km', good: 'Supermarket close by', bad: 'Fewer supermarkets than you want', gain: 'more supermarkets', goesWith: ['cafes_restaurants', 'doctors', 'stations'] },
  pubs: { name: 'Pubs', icon: Beer, tile: [['pub', 38, 66, 0.61]], says: '% of 100 homes have # within 1 km', good: 'A pub close by', bad: 'Fewer pubs than you want', gain: 'more pubs', goesWith: ['cafes_restaurants', 'period_homes', 'water'] },
  clean_air: { name: 'Clean air', icon: Wind, tile: [['birds', 24, 30, 1.3], ['kite', 74, 26, 1.05]], says: 'Cleaner than in %% of England', good: 'Clean air', bad: 'Less clean air than you want', gain: 'cleaner air', goesWith: ['woods', 'park', 'quiet'] },
  period_homes: { name: 'Period homes', icon: Landmark, tile: [['old', 28, 66, 0.56]], says: '% of 100 homes were built before 1919', good: 'Lots of period homes', bad: 'Fewer period homes than you want', gain: 'more period homes', goesWith: ['gardens', 'pubs', 'closes'] },
  outstanding_secondary: { name: 'Outstanding secondary', icon: School, tile: [['secondary', 14, 66, 0.68]], says: '% of 100 homes have # within 3 km', good: 'Outstanding secondary nearby', bad: 'No outstanding secondary close by', gain: 'an outstanding secondary', goesWith: ['outstanding_primary', 'grammar_schools', 'nurseries'] },
  grammar_schools: { name: 'Grammar school', icon: Award, tile: [['grammar', 26, 66, 0.56]], says: '% of 100 homes have # within 8 km', good: 'Grammar school nearby', bad: 'No grammar school close by', gain: 'a grammar school', goesWith: ['outstanding_secondary', 'outstanding_primary', 'libraries'] },
  nurseries: { name: 'State nursery', icon: Baby, tile: [['nursery', 18, 66, 1.02]], says: '% of 100 homes have # within 1 km', good: 'Nursery close by', bad: 'No state nursery close by', gain: 'a state nursery', goesWith: ['outstanding_primary', 'playgrounds', 'park'] },
  gyms: { name: 'Gyms', icon: Dumbbell, tile: [['gym', 28, 66, 0.93]], says: '% of 100 homes have # within 1 km', good: 'Gym close by', bad: 'Fewer gyms than you want', gain: 'more gyms', goesWith: ['park', 'supermarkets', 'doctors'] },
  doctors: { name: 'Doctors', icon: Stethoscope, tile: [['doctor', 27, 66, 1]], says: '% of 100 homes have # within 1 km', good: 'Doctor close by', bad: 'Fewer doctors than you want', gain: 'more doctors', goesWith: ['supermarkets', 'libraries', 'gyms'] },
  libraries: { name: 'Library', icon: Library, tile: [['library', 21, 66, 0.96]], says: '% of 100 homes have a library within 1 km', good: 'Library close by', bad: 'No library close to most homes', gain: 'a library close by', goesWith: ['outstanding_primary', 'cafes_restaurants', 'park'] },
  tube: { name: 'Tube station', icon: Tunnel, tile: [['f_tube', 37, 15, 2.2]], says: '% of 100 homes have a Tube station within 1 km', good: 'Tube close by', bad: 'No Tube close to most homes', gain: 'the Tube close by', goesWith: ['stations', 'supermarkets', 'cafes_restaurants'] },
  proud: { name: 'Proud to live here', icon: Heart, tile: [['f_proud', 37, 15, 2.2]], says: '% of 100 residents are proud to live here', good: 'Residents are proud of it', bad: 'Fewer residents are proud of it', gain: 'proud neighbours', goesWith: ['crime', 'owned', 'period_homes'] },
  owned: { name: 'Owner-occupied homes', icon: Key, tile: [['f_owned', 37, 15, 2.2]], says: '% of 100 homes belong to those who live in them', good: 'Mostly owners', bad: 'Fewer owners than you want', gain: 'more owners', goesWith: ['gardens', 'proud', 'closes'] },
  closes: { name: 'Homes in a close', icon: Signpost, tile: [['f_closes', 37, 15, 2.2]], says: '% of 100 homes are in a close', good: 'Many homes in a close', bad: 'Fewer closes than you want', gain: 'more homes in a close', goesWith: ['quiet', 'playgrounds', 'crime'] },
}

const GROUPS: Record<string, LucideIcon> = { prices: Pound, schools: School, green: Tree, nearby: Pin, safety: Shield, homes: House, future: Construction, people: Users, origin: Globe }
const OTHERS: Record<string, [string, LucideIcon]> = { price: ['Price', Pound], sold: ['Homes sold a year', House] }

export const nameOf = (id: string) => DRAWN[id]?.name ?? OTHERS[id]?.[0] ?? (id.startsWith('to_') ? 'Way home' : data.catalogue.metrics[id].name)
export const iconOf = (id: string) => DRAWN[id]?.icon ?? OTHERS[id]?.[1] ?? (id.startsWith('to_') ? Train : GROUPS[data.catalogue.metrics[id].group!])
export const pageOf = (id: string) => `/wish/${id === 'primary_results' ? 'outstanding_primary' : id}` as const
export const tileOf = (id: string): Placed[] => DRAWN[id]?.tile ?? [[`f_${data.catalogue.metrics[id].group}`, 37, 15, 2.2]]
