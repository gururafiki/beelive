# Tasks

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

**Next, in this order**

- [x] Website online at [beelive.rafiki.guru](https://beelive.rafiki.guru), as one more service on Muffin's server. Browsers
  check every time if the numbers are still the newest, because app and numbers belong together
- [x] New numbers every month, by GitHub Actions. If a source or a check fails, the old ones stay online
- [x] Android: the map for phones, and [the newest app](https://github.com/gururafiki/beelive/releases/latest/download/beelive.apk),
  built on GitHub. Each drawing is a single picture there, so that the 20 homes of an area open fast
- [x] iPhone: the website on the Home Screen, with its own icon and without the browser's bars. The steps are on the page about the
  numbers
- [ ] Look at the map on a real iPhone. The emulated ones on GitHub can't show any map, not even the example of its makers
- [ ] Some time in 2027, Android phones will only install apps that are registered with Google. Free for up to 50 devices
- [ ] Before January 2028: a new token for the secret `DEPLOY_DISPATCH_TOKEN`, because it only lasts a year. Without it, nothing
  goes online by itself

**Later**

- [ ] Way home from an address, such as an office, and not only from a station. Every station in walking distance counts, with
  the walk to it. With "direct", the time is that of the direct way and its walks, even if a way with a change is faster.
  A smaller first step: two places with "or", so that one of them is enough
- [ ] Show the way behind the minutes: the walk to the station, which line or bus from where to where, any change, and the
  walk at the end. So far the data only has the minutes
- [ ] Wish pages with the same pictures as the area page: while you move the slider, the 20 people or homes change with it,
  for example for ethnic groups, ages or bedrooms
- [ ] Neighborhood pictures that show everything an area has, not only what you wished for, on its page and on the cards:
  woods, water, pubs and station, and its people with their ethnic groups, ages and families
- [ ] Quick filters on the page with the wishes: White, Asian, Black or Jewish community, each by a minimum share of that group,
  and little social housing. You can change every limit
- [ ] One button that opens all matching areas on Rightmove, Zoopla and OnTheMarket. So far each area has its own links
- [ ] What a bit less or more money buys in an area, in m². So far only for your own budget
- [ ] All results as a list, with the number behind each missed wish
- [ ] On a computer: point at the map to see the name of an area and what it misses
- [ ] A search as a link, to send your street to somebody, and "Try an example"
- [ ] Compare: the same pictures of both areas next to each other
- [ ] Find an area by its name on the map and open its page. So far you can only search for one to compare it
- [ ] A minimum price
- [ ] Two people, one street

Left out to keep the app simple, the preview has them: home details as "nice to have" ("Edwardian, if possible"), more than
two stations, and trips over 90 minutes.

## Phase 3: More signals

- [x] Flood risk, council tax, rents, and how many residents are proud to live there
- [x] How areas change: new homes, planned homes, growth areas, more people with a degree
- [ ] Conservation areas
- [ ] Commute by bike, on foot and by car

## Phase 4: Individual homes

- [ ] Energy certificates: period, size, energy use, loft potential
- [ ] Extension potential from approved lofts nearby and planning limits
- [x] Homes for sale: links to the property portals for everyone, and a list for each ward on your own computer
- [ ] Homes for sale for everyone: choose a [source that allows it](docs/data-sources.md#homes-for-sale)

## Phase 5: Community

- [ ] Saved searches on all your devices, and reviews of areas. Both need the sign-in from phase 6
- [ ] Mode for renters

## Phase 6: Open to everyone

Phase 2 puts BeeLive online on Muffin's server, which is enough for personal use. Before a real launch:

**A home of its own**

- [ ] A separate deployment repository, with its own server and its own domain, so that BeeLive shares nothing with Muffin
- [ ] Split this repository into several, like Muffin: app, data and deployment

**Sign-in and database**

- [ ] Sign-in in the same way as in Muffin, with Supabase
- [ ] Move the data to PostgreSQL with Supabase, which then handles both sign-in and data. Compare the speed before and
  after: today all numbers are on the device, so every change of a wish shows at once

**Stores**

- [ ] Google Play: developer account ($25 once), page with pictures, form about data safety, test group, release from GitHub
- [ ] App Store: Apple's developer account ($99 a year), iPhone app built on GitHub, TestFlight, page with pictures, review
- [ ] What both stores ask for: a privacy policy, and a way to delete your account inside the app

**Security**

- [ ] Review of app, server, workflows and keys, and everything it finds fixed
- [ ] Security headers, limits for requests, and rules on every table, so that people only reach their own data
- [ ] Backups, with one restored as a test. Monitoring, and a message when the website is down

**Licences and law**

- [ ] A licence for our own code. So far there is none, so nobody else may use it
- [ ] Go through the [licence of every source](docs/data-sources.md#licences) again. The Greater London Authority names none
  for its planning data, so ask them, and check the one of the rail timetable
- [ ] The map in the background comes from OpenFreeMap, which is free but promises nothing. Choose one that we can rely on
- [ ] Privacy policy, terms of use and contact. Check if we have to register with the data protection office (ICO)
- [ ] Name and logo: think again, and check that nobody else owns them

**Polish**

- [ ] Clean up: the old preview, leftovers in the code, old branches
- [ ] Try it with people who don't know BeeLive, with a screen reader, on old phones and with a slow connection
- [ ] First visit: say in a few words what BeeLive does. A way to ask for help and to report a mistake

## The example search

A family looking for a house wants:

- 3 or more bedrooms for up to £700,000, where prices don't fall
- up to 45 minutes to Kings Cross by public transport
- an outstanding primary school nearby, and good results in general
- quiet streets, and a park nearby

The budget and the commute are must-haves. 90 wards have both, 13 of them fit all 7 wishes, and 29 miss one. The search
is behind the link "Try an example" in the preview, and a test checks it.
