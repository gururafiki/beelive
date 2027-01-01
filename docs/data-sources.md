# Data sources

Everything here is free and open, except the [homes for sale](#homes-for-sale). Exact names, links and credit lines are
in [metrics.yaml](../pipeline/metrics.yaml), and the app shows them.

## In use

| What | Source | Detail | Period | Good to know |
|---|---|---|---|---|
| Boundaries, postcodes | Office for National Statistics (ONS) | postcode | May and November 2026 | Surrey's 11 districts become 2 councils in April 2027. Then change the edition in [config.yaml](../pipeline/config.yaml) |
| Owners and renters, home types, cars, families, age, education, jobs, origin, religion | Census, ONS via Nomis | neighbourhood | March 2021 | The next census is in 2031 |
| Household income | ONS estimates | groups of ~5 neighbourhoods | April 2022 to March 2023 | Estimates, so small differences mean little |
| Better or worse off | English Indices of Deprivation | neighbourhood | 2025 | Compared with all of England |
| Noise from all roads, railways and airports together | The numbers behind that index, from Defra | neighbourhood | 2021 | Few planes flew in 2021, so near Gatwick it shows less noise than usual. It says nothing about a single street |
| Gardens, clean air, road accidents, energy efficiency, broadband, patients per GP, life without a car | The numbers behind that index | neighbourhood | 2023 or 2024, accidents 2019 to 2023 | Air is calculated per square kilometre. Balconies don't count as gardens. 40% of homes have no energy certificate and are estimated |
| Building age, homes built since 2021, bedrooms, bungalows | Council tax records | neighbourhood | March 2026 | Counts are rounded to 10, and very small ones are hidden. Bedrooms are known for 97% of homes, not for caravans |
| Listed buildings | National Heritage List, Historic England | exact place | current | A hint at Georgian streets. A listed terrace can count as one building |
| Prices per type, price change | HM Land Registry: every sale, and the official index | each sale | up to last month, index two months behind | The last two months of sales are incomplete |
| Typical price by type, bedrooms and size, £/m² | UCL: sales linked to energy certificates (rooms, floor area, building age) | each sale | November 2019 to October 2024 | Newer sales have no size yet. New homes have a floor area but no rooms. Old homes often have the wrong age, so we combine it with council tax records. A new edition appears about once a year |
| Council tax | Ministry of Housing, Communities and Local Government | borough | April 2026 to March 2027 | For two adults in band D, with everything on the bill. Every March there is a new file at a new address |
| Rents per number of bedrooms | Price Index of Private Rents, ONS | borough | every month, one month behind | Covers old contracts too, so a new one usually costs more. Nothing for the City of London |
| Floods from rivers and the sea | Environment Agency | postcode | December 2026, a few times a year | Counts flood walls and barriers |
| Floods after heavy rain | Environment Agency | borough | November 2026, a few times a year | Streets differ a lot, but below the borough there are only maps |
| Planned homes | Planning London Datahub, Greater London Authority | each site, London only | every day | An estimate: a renewed plan can count twice, and some plans are never built |
| Growth areas | Opportunity areas of the London Plan | exact outline, London only | December 2025 | 35 of the 47 areas. The others have no fixed outline yet, for example Bromley, Kingston and Sutton. The help text names them all |
| More people with a degree | Census 2011 and 2021 | neighbourhood | 2011 to 2021 | The best open sign that better-off people move in, but it ends in 2021 |
| Proud to live here | Community and Engagement Survey, Department for Culture, Media and Sport | borough | October 2025 to March 2026 | A survey: about 5 points more or less can be chance |
| Crime and its trend | police.uk | neighbourhood | last 12 months, and the same months two years before | No transport police, so crimes on trains and in stations are missing. City centres look worse than they are, because few people live there |
| Schools, state nurseries, private schools | Department for Education, Ofsted | each school | last 3 school years, monthly grades | Results and grades for state schools only. "Near" is in a straight line, because catchment areas are not published |
| Parks | OS Open Greenspace | entrances | twice a year | Public parks only, not woods or commons |
| Playgrounds, shops, pubs, gyms, doctors, pharmacies, libraries, woods, rivers, lakes | OpenStreetMap | exact place | current | Volunteers map it, so some places are missing. Some woods are private |
| Closes and cul-de-sacs | OpenStreetMap | each street | current | Streets with only one way in for cars. A small estate behind a single entrance counts too |
| Commute | National rail and Tube timetable, bus timetables (DfT), OpenStreetMap streets | neighbourhood to about 900 stations | January 2027 | Planned times, without delays |
| Railway noise | Defra noise maps | 10 m grid | 2017 | Trains only, without Tube, DLR and trams |
| Aircraft noise | Department for Transport contours | exact lines | 2015 | Heathrow, Gatwick and Stansted. London City, Luton and small airports are missing |

## Still to add

| What | Source | Phase |
|---|---|---|
| Conservation areas, approved loft conversions | London planning data. Partly missing outside London | 3 |
| Noise of a single street | Defra's noise maps of 2022. The server blocks automated downloads, so it needs a request form | 4 |
| Period, size, energy use and roof of each home | Energy certificates. Needs a free GOV.UK login | 4 |

HM Land Registry also publishes a monthly file that links new sales to property IDs, and removes it a month later.
[property_ids](../tables/property_ids) keeps them, so that phase 4 can add sizes to sales after October 2024.

## Not available for free

| What | Situation | What we do instead |
|---|---|---|
| Homes for sale | Rightmove, Zoopla and OnTheMarket have no free access and don't allow programs to read their sites | Links to their search for the area, and a list for your own use, see [below](#homes-for-sale) |
| Georgian or Victorian? | Every open source has one group for all homes from before 1900. Colouring London collects building years, but has them for only 1 in 5 buildings in London and none outside | Listed buildings as a hint |
| Planned homes outside London | The only open list is the national register of brownfield land. Some councils haven't updated it for years, others leave out how many homes they plan | The app says "Only known in London" |
| Reviews of areas | No open data | How many residents are proud to live there, and our own reviews in phase 5 |
| School catchment areas | Each council publishes its own, often as PDF | Show strong schools nearby |
| Garage, parking or garden of one home | Not in any open data | Hints per area, such as how many households have two cars |

## Homes for sale

Everyone gets links to Rightmove, Zoopla and OnTheMarket, with the area, type, bedrooms and price already set. No program
may open these sites, so after a change to the links, click each one yourself.

On your own computer, the app and the preview also list the homes for sale in a ward. They come from
[GetMovely](https://getmovely.co.uk/mcp), a free service that reads the portals. It allows personal use, but no copying.
So we only ask when you open a ward, read at most 200 adverts, show at most 100 homes and forget them the next day. If
GetMovely ever stops, the links are still there.

How good is it? Checked on 31 December 2026:

| Question | Answer |
|---|---|
| Are all homes there? | No, about 3 of 4. Of 236 homes that agents call available, 145 were there at the same price. By the agents' own pages, about a quarter of the others were already gone, and some just had a new price |
| Are the listed homes still on sale? | Nearly all, 19 of 20. But of 182 homes that agents call under offer, 22 were still listed |
| Are they in the right ward? | Of 399 homes in ten wards whose postcode we know, 370 land in the right one without it. 22 are shown as "maybe in the next ward", and 7 are wrong |
| Do we know their size? | For 85% in Walthamstow, and for 52% to 68% in five other places. Without it there is no comparison with the usual price |

To show homes to everyone, BeeLive needs a source that allows it, or written permission from GetMovely or MyPorta. These
are the choices, as of December 2026:

| Source | What you get | Cost | May BeeLive show it to everyone? |
|---|---|---|---|
| [MyPorta](https://www.myporta.co.uk/ai-assistants) | Price, type, bedrooms, status, link to the agent. No size | Free | Only with written permission |
| [Flip Property](https://flipproperty.uk/price) | Price, address, position, type, bedrooms, price changes, link to the agent. No size | £0.001 per home, free for 14 days | Yes, when a user asks |
| [PropertyData](https://propertydata.co.uk/api/pricing) | Price, type, bedrooms, position, days on sale, link, sometimes the size. No photos | £30 + VAT a month | Yes |
| [PaTMa](https://www.patma.co.uk/property-data-api/pricing/) | The most detail: also description, tenure, agent and price history | £20 + VAT a month, and £0.002 to £0.008 per request | Its terms don't say, so ask |
| [Homedata](https://homedata.co.uk/live-listings-api) | The feed of Home.co.uk | On request | By contract |

## Licences

Almost everything uses the Open Government Licence, which allows any use with a credit line. OpenStreetMap uses the
Open Database License: credit it, and share improvements to its data. The planning data of the Greater London Authority
is public, but names no licence. Before ever charging for the app, ask them, and check the licence of the rail timetable.
