# What is done

Open tasks are [issues on GitHub](https://github.com/gururafiki/beelive/issues). Their status says what is next.

## Phase 0: Foundation

- [x] Architecture, data source and task documents
- [x] Pipeline: one file per source, one catalogue of filters, checks on the data
- [x] 62 boroughs, 1,194 wards, 7,318 neighbourhoods and all their postcodes
- [x] First complete slice: census to map
- [x] Prove the two risky parts: noise maps, and commute with trains and buses on a normal Mac
- [x] Keep Land Registry's monthly property IDs. September and November 2026 are saved, October went offline before we started

## Phase 1: Core filters

- [x] Commute by public transport to every station
- [x] House prices: typical price per type and bedrooms, change per type over 1, 2, 3, 5 and 10 years
- [x] Census: owners and renters, origin, religion, age, families, jobs, education, cars
- [x] Schools within reach, with results and one Ofsted scale
- [x] Noise from all roads, railways and aircraft, and homes in a close or cul-de-sac
- [x] Crime per 1,000 residents, last 12 months, and whether it rises or falls
- [x] Parks, playgrounds, woods, water, gardens, clean air
- [x] Stations, shops, pubs, gyms, doctors, pharmacies, libraries, broadband
- [x] Building age, home types, bedrooms, energy efficiency, income, deprivation
- [x] Filters that ask like a home buyer: "typical price up to £800,000", "at least 1 outstanding school"
- [x] Size filter linked to the price: what 120 m² costs in each area, and what size £800,000 buys
- [x] Homes by age: Georgian and Victorian, Edwardian, 1920s–30s, 1950s–70s, 1980s–90s and newer, each with price, size and sales per year
- [x] Listed buildings nearby, as a hint at Georgian streets
- [x] A help text on every filter, and how many more areas would fit without it. Closed sections name what is inside
- [x] Must-haves: tick what you can't do without. Areas without it are left out, the others are listed by how many wishes they miss
- [x] The example search below gives a sensible shortlist

## Phase 2: Hosting and app

- [x] Agree on the look of the app: "My street", a picture of a street that changes with every choice
- [x] Your home, your way home, pictures to tap for wishes, a page with choices or a slider for each wish, must-haves
- [x] Map of wards and boroughs with cards, a page for each area, prices with links to property portals, comparison
- [x] Layout for phones and computers, evening light after sunset, flags when an area has it all
- [x] Tests: the rules behind search and picture, and a walk through the app in the browser
- [x] Area page: all numbers in closed sections with their sources, the number of residents, and the schools nearby with
  results and Ofsted grade
- [x] Numbers that make a whole, such as ages, religions or types of homes, as one picture of 20 people or homes for each
  topic, or as a pie chart
- [x] Price change for every type of home, in the section "Prices and costs" of the area page
- [x] Homes for sale in the app, on your own computer, compared with the usual price for their size
- [x] Map coloured by any number, such as price or crime, with a legend
- [x] Six shades of green on the map, from no wish missing to five or more, with a legend
- [x] The next area opens at the topic that you were reading, and the name of the area stays visible
- [x] Way home without changes: "direct" or "at most 1 change" next to the minutes
- [x] Compare any two areas or boroughs. You choose both by name, borough, postcode or station, or on the map

**Online**

- [x] Website online at [beelive.rafiki.guru](https://beelive.rafiki.guru), as one more service on Muffin's server. Browsers
  check every time if the numbers are still the newest, because app and numbers belong together
- [x] New numbers every month, by GitHub Actions. If a source or a check fails, the old ones stay online
- [x] Android: the map for phones, and [the newest app](https://github.com/gururafiki/beelive/releases/latest/download/beelive.apk),
  built on GitHub. Each drawing is a single picture there, so that the 20 homes of an area open fast
- [x] iPhone: the website on the Home Screen, with its own icon and without the browser's bars. The steps are on the page about the
  numbers

Left out to keep the app simple, the preview has them: home details as "nice to have" ("Edwardian, if possible"), more than
two stations, and trips over 90 minutes.

## Phase 3: More signals

- [x] Flood risk, council tax, rents, and how many residents are proud to live there
- [x] How areas change: new homes, planned homes, growth areas, more people with a degree

## Phase 4: Individual homes

- [x] Homes for sale: links to the property portals for everyone, and a list for each ward on your own computer

## The example search

A family looking for a house wants:

- 3 or more bedrooms for up to £700,000, where prices don't fall
- up to 45 minutes to Kings Cross by public transport
- an outstanding primary school nearby, and good results in general
- quiet streets, and a park nearby

The budget and the commute are must-haves. 90 wards have both, 13 of them fit all 7 wishes, and 29 miss one. The search
is behind the link "Try an example" in the preview, and a test checks it.
