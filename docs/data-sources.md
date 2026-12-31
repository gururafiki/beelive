# Data sources

Everything here is free and open. Exact names, links and credit lines are in
[metrics.yaml](../pipeline/metrics.yaml), and the app shows them.

## In use

| What | Source | Detail | Period | Good to know |
|---|---|---|---|---|
| Boundaries, postcodes | Office for National Statistics (ONS) | postcode | May and November 2026 | Surrey's 11 districts become 2 councils in April 2027. Then change the edition in [config.yaml](../pipeline/config.yaml) |
| Owners and renters, home types, cars, families, age, education, jobs, origin, religion | Census, ONS via Nomis | neighbourhood | March 2021 | The next census is in 2031 |
| Household income | ONS estimates | groups of ~5 neighbourhoods | April 2022 to March 2023 | Estimates, so small differences mean little |
| Better or worse off | English Indices of Deprivation | neighbourhood | 2025 | Compared with all of England |
| Noise from all roads, railways and airports together | The numbers behind that index, from Defra | neighbourhood | 2021 | Few planes flew in 2021, so near Gatwick it shows less noise than usual. It says nothing about a single street |
| Gardens, clean air, road accidents, energy efficiency, broadband, patients per GP, life without a car | The numbers behind that index | neighbourhood | 2023 or 2024, accidents 2019 to 2023 | Air is calculated per square kilometre. Balconies don't count as gardens. 40% of homes have no energy certificate and are estimated |
| Building age, bedrooms, bungalows | Council tax records | neighbourhood | March 2026 | Very small counts are hidden |
| Listed buildings | National Heritage List, Historic England | exact place | current | A hint at Georgian streets. A listed terrace can count as one building |
| Prices per type, price change | HM Land Registry: every sale, and the official index | each sale | up to last month, index two months behind | The last two months of sales are incomplete |
| Typical price by type, bedrooms and size, £/m² | UCL: sales linked to energy certificates (rooms, floor area, building age) | each sale | November 2019 to October 2024 | Newer sales have no size yet. New homes have a floor area but no rooms. Old homes often have the wrong age, so we combine it with council tax records. A new edition appears about once a year |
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
| Flood risk, council tax bills, rents, "proud to live here" survey | Environment Agency, GOV.UK, ONS | 3 |
| Planned homes, growth areas, conservation areas, approved loft conversions | London planning data. Partly missing outside London | 3 |
| Noise of a single street | Defra's noise maps of 2022. The server blocks automated downloads, so it needs a request form | 4 |
| Period, size, energy use and roof of each home | Energy certificates. Needs a free GOV.UK login | 4 |

HM Land Registry also publishes a monthly file that links new sales to property IDs, and removes it a month later.
[property_ids](../tables/property_ids) keeps them, so that phase 4 can add sizes to sales after October 2024.

## Not available for free

| What | Situation | What we do instead |
|---|---|---|
| Homes for sale | Rightmove, Zoopla and OnTheMarket have no free access, and Rightmove prohibits scraping | Link to their search for the area. Decide on paid data in phase 4 |
| Georgian or Victorian? | Every open source has one group for all homes from before 1900. Colouring London collects building years, but has them for only 1 in 5 buildings in London and none outside | Listed buildings as a hint |
| Reviews of areas | No open data | Survey results in phase 3, our own reviews in phase 5 |
| School catchment areas | Each council publishes its own, often as PDF | Show strong schools nearby |
| Garage, parking or garden of one home | Not in any open data | Hints per area, such as how many households have two cars |

## Licences

Almost everything uses the Open Government Licence, which allows any use with a credit line. OpenStreetMap uses the
Open Database License: credit it, and share improvements to its data. Before ever charging for the app, check the
licence of the rail timetable.
