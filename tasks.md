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

- [ ] Preview map online: GitHub repository, Docker image, DNS line, own stack on the VM
- [ ] Monthly refresh on GitHub Actions
- [ ] Agree on the look of the app, then build the map with a ward and borough switch
- [ ] Filter panel like the one in the preview, match score and "what you give up"
- [ ] Area page, comparison of areas, links to property portals
- [ ] Test builds on iPhone and Android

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

- [ ] Accounts, saved searches, reviews of areas
- [ ] Mode for renters, app store release

## The example search

A family looking for a house wants:

- 3 or more bedrooms for up to £700,000, where prices don't fall
- up to 45 minutes to Kings Cross by public transport
- an outstanding primary school nearby, and good results in general
- quiet streets, and a park nearby

The budget and the commute are must-haves. 90 wards have both, 13 of them fit all 7 wishes, and 29 miss one. The search
is behind the link "Try an example" in the preview, and a test checks it.
