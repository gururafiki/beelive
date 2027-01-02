// The files that the pipeline makes, see "What the app loads" in docs/architecture.md.

import type { Shape } from './portals.ts'

export type Level = 'wards' | 'boroughs'
type Numbers = (number | null)[]

export type Areas = {
  id: string[]
  name: string[]
  borough: string[]
  residents: number[]
  centre: [lon: number, lat: number][]
  values: Record<string, Numbers>
  district?: (string | null)[]
  from_borough?: Record<string, string[]>
}

export type Metric = {
  name: string
  about?: string
  unit: string
  word?: string
  source: string
  group?: string
  good?: 'high' | 'low'
  at_least?: number[]
  up_to?: number[]
  few?: number
  many?: number
  none?: number
  years?: number[]
  bedrooms?: number[]
  rooms?: Record<string, number>
  only?: string
  more?: boolean
  filter?: boolean
  gaps?: string
  average?: number // of a part of a whole: its share in all areas together
}

export type Source = { name: string; url: string; licences: string[]; credit: string; date: string }

export type Catalogue = {
  format: number
  groups: Record<string, { name: string; about: string; more?: string }>
  licences: Record<string, { name: string; url: string }>
  sources: Record<string, Source>
  search: Record<string, Metric>
  metrics: Record<string, Metric>
  wholes: Record<string, { group: string; name: string; ordered?: boolean; parts: Record<string, string> }> // numbers that add up to 100%
}

export type Station = { id: string; name: string; lat: number; lon: number }

// Homes sold in the last years: one row for each ward, type, age, number of rooms, price step and size step.
export type Homes = {
  types: string[]
  ages: string[]
  years: number
  price_step: number
  size_step: number
  ward: number[]
  type: number[]
  age: number[]
  rooms: number[]
  price: number[]
  size: number[]
  n: number[]
}

// A state school, and how many of 100 homes are close to it in the wards around it
export type School = {
  urn: string
  name: string
  phase: 'primary' | 'secondary'
  selective: boolean
  result: number | null
  ofsted: number | null
  near: Record<number, number>
}

export type Data = {
  catalogue: Catalogue
  wards: Areas
  boroughs: Areas
  homes: Homes
  stations: Station[]
}

// The minutes home from each station that somebody travels to: the fastest way, with at most one change, and without any
export type Changes = 'one_change' | 'direct'
type Minutes = Record<Level, Numbers>
export const minutes: Record<string, Minutes & Record<Changes, Minutes>> = {}

// How the files are built up, as in pipeline/build.py. An installed app that is older can't read them.
const FORMAT = 1
export class TooOld extends Error {}

// Everything is loaded before the first screen, so the rest of the app can simply use `data`.
export let data: Data

// The website has the files next to the app. Phones get them from there.
const WEBSITE = process.env.EXPO_PUBLIC_WEBSITE ?? (process.env.EXPO_OS === 'web' ? '' : 'https://beelive.rafiki.guru')
export const website = (path: string) => `${WEBSITE}/${path}`
const fromWeb = async (name: string) => {
  const answer = await fetch(website(`data/${name}`))
  if (!answer.ok) throw new Error(`${name}: ${answer.status}`)
  return answer.json()
}
let read: (name: string) => Promise<any> = fromWeb

export async function load(from = fromWeb) {
  read = from
  const files = ['metrics.json', 'wards.json', 'boroughs.json', 'sold_homes.json', 'stations.json']
  const [catalogue, wards, boroughs, homes, stations] = await Promise.all(files.map((file) => read(file)))
  if (catalogue.format !== FORMAT) throw new TooOld(`The numbers have format ${catalogue.format}, this app reads ${FORMAT}`)
  data = { catalogue, wards, boroughs, homes, stations }
}

export async function loadStation(id: string) {
  minutes[id] ??= await read(`commute/${id}.json`)
}

// The outline of an area. The map has these files as well, so the browser usually knows them already.
export async function loadShape(level: Level, id: string): Promise<Shape> {
  const { features } = await read(`${level}.geojson`)
  return features.find(({ properties }: any) => properties.id === id).geometry
}

// The names of schools are a big file that most people never need.
export let schools: School[] | undefined
export const loadSchools = async () => (schools ??= await read('schools.json'))

export const station = (id: string) => data.stations.find((one) => one.id === id)

// An area by its id. The City of London is both a ward and a borough, so the level that you look at comes first.
export function find(id: string, level: Level) {
  const other = level === 'wards' ? 'boroughs' : 'wards', at = (data[level].id.includes(id) ? level : other) as Level
  return { level: at, area: data[at].id.indexOf(id) }
}
export const areaName = (id: string, level: Level) => { const { level: at, area } = find(id, level); return data[at].name[area] }
