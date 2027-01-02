# Architecture

BeeLive helps home buyers find an area to live in and around London. You set what matters to you, the map
shows which wards and boroughs fit, and every area says what you would give up there.

## Key decisions

| Topic | Decision | Why |
|---|---|---|
| Backend | A Python pipeline that writes plain files. No database, no API | The data is read-only and a few MB, so the device can filter it instantly |
| App | Expo for web, Android and iPhone, with MapLibre and free OpenStreetMap maps | One codebase. Only the map, the slider and the drawings need a version for phones and one for the web |
| Hosting | One small nginx container on Muffin's Oracle VM, as one more service in its stack | HTTPS and the domain already work there, it costs nothing extra, and it is rolled out like Muffin's own parts |
| Updates | GitHub Actions once a month | Free. If a data check fails, nothing ships and the old data stays live |
| Coverage | Greater London and 29 districts around the M25 | 62 boroughs and 1,194 wards. The City of London counts as one ward, because most of its wards have no residents to measure |
| Repository | One for everything: app, data and deployment | App and numbers must fit together, so one pull request changes and checks both |
| Smallest unit | The census neighbourhood ("LSOA", about 1,700 people, 7,318 of them) | Most sources publish it, and it survives changes to wards and councils |
| Filters | One file, [metrics.yaml](../pipeline/metrics.yaml), describes them all | A new filter needs no change in the app |
| Trade-offs | Everything you choose is a wish or a must-have. Areas without a must-have are left out, the others are listed by how many wishes they miss | This is the core of the product, and a number of missed wishes is easier to understand than a score |
| Origin and religion | Neutral facts you can filter by, never scored as good or bad | Keeps the app factual |
| Homes for sale | Links to the property portals for everyone, a list of homes only on your own computer | No free source allows more, see [data sources](data-sources.md#homes-for-sale) |

## How it works

```
Open data (police, census, Land Registry, timetables, ...)
      │
      ▼
pipeline/sources/*.py     one small file per source: download, then SQL
      │
      ▼
tables/                   small results, kept in git
      │   pipeline/build.py: neighbourhood → ward → borough
      ▼
dist/                     JSON and map shapes, all the app needs
      │   checks pass → one Docker image with web app and data
      ▼
Muffin's Oracle VM        existing Traefik + Cloudflare → BeeLive's nginx container
      │
      ▼
App on web, iOS, Android  filters and scores on the device
```

`data/` holds downloads and big intermediate files. It is not in git and can be deleted at any time.

## How the filters work

They follow the order in which people look for a home, and ask the way people ask:

1. **Your home:** type, building period, bedrooms, size, price, how prices changed, and how many are sold per year. All of it is about homes like the one described here, so this comes first. Size and price are linked both ways:
   choose 120 m² to see what that costs in each area, or choose £800,000 to see what size it buys. Once a home is
   described, areas with fewer than 4 sales of such homes a year are left out: there is hardly anything to buy.
2. **Your way home** from any station, or from two if somebody else travels too. It can be direct, or with at most one
   change.
3. **Around it:** costs, schools, quiet and green, stations and shops, safety, homes, how the area is changing, people,
   origin. Less common filters are in closed sections that name what is inside, so that no filter seems to be missing.

| Kind of filter | People choose | An area fits if |
|---|---|---|
| Things to count: outstanding schools, playgrounds, pubs | 1+, 2+, 3+ | at least half of its homes have that many nearby |
| True or not for each home: a park within 500 m, away from traffic noise | Most homes, nearly all | at least 50% or 80% of its homes have it. For bad things such as railway noise: at most 20% or 5%, for floods at most 5% or 1% |
| Better or worse: school results, crime, gardens, clean air | Better than average, best 25%. For changes also "not falling" or "not rising". In the app also a limit of your own, with a slider | it is on the better side of the middle ward, among the best quarter, or within your limit |
| Costs: council tax, rent | Up to £1,500, £2,000 and so on | it costs no more. The rent is the one for the bedrooms you chose |
| Neutral facts that are rare in most areas: planned homes, homes built since 2021 | Few, many | its number is below or above a fixed limit, such as 2% and 10% for planned homes |
| Neutral facts: period homes, owner-occupied homes, origin | From–to, with a slider | its number is between the two handles |

Every filter has a help text: what it counts, what the choices mean, and where and when the numbers come from. Below a
filter in use you see how many more areas would fit without it. That shows which wish costs the most, and how the
wishes affect each other.

**Must-haves.** Every filter in use can be a must-have. With it, areas without this are left out. The others are
listed by how many of the remaining wishes they miss, and each miss is shown with its number, such as "Primary school
results: 67.2% instead of at least 69.4%".

Type, building period, bedrooms and size decide which sold homes count for prices and everything else about the home. So
in the app they are always must-haves. In the preview you can take the tick away. Then all homes count, and it is a
wish like any other: at least 4 such homes a year should be sold there for the price you chose. "Edwardian, if
possible" works that way.

## The app

| In `app/` | Content |
|---|---|
| `src/app/` | One file per screen, named like its address: `wish/[id].tsx` is `/wish/park` |
| `src/components/` | Parts of screens: map, cards, tiles, houses that count |
| `src/street/` | The pictures. `rules.ts` decides what stands where in the street, `twenty.ts` and `people.ts` draw the 20 people or homes of an area, `drawings.json` has all drawings |
| `src/data.ts`, `src/search.ts` | Loads the numbers, finds and sorts the areas |
| `src/names.ts` | Finds stations and areas by what you type. An area also by its borough, its postcode or a station nearby |
| `src/colours.ts` | The colours of the map: how well areas fit, or the steps of a number |
| `src/wishes.ts`, `src/words.ts` | Names, icons and drawings of the wishes, and everything the app says about a number |
| `src/brand.ts` | The name and the logo. The name is also in `app.json` and `public/manifest.json`. `npm run icons` draws the icons from the logo |
| `public/` | Files that are copied as they are. `data` is a link to `dist/`, so the app always shows the newest build |

Everything that isn't special to BeeLive comes from ready-made packages: Expo Router for the screens, Tailwind CSS
(through Uniwind) for styles, React Native Reusables for buttons and switches, Lucide for icons, Zustand to remember your
choices, React Native SVG and Reanimated for the picture, MapLibre with OpenFreeMap for the map, SunCalc for the sunset.

- **The street** is a list of drawings, each with a place, a size and a layer. A choice makes a new list, and what was
  there before glides to its new place. The same rules draw the street you wish for, the one of an area with what it
  really has, and the small ones on the cards. Something an area misses is grey and dashed.
- **Website and phone app** are the same code. Files with two versions, such as `AreaMap.tsx` for phones and `AreaMap.web.tsx` for
  browsers, share the rest in a third one. The phone app gets its numbers from the website. If it is too old for them (`FORMAT`
  in `pipeline/build.py` and `src/data.ts`), it asks for a newer version. A phone would build a drawing from
  hundreds of parts, one by one. So there, `Drawing.tsx` turns each drawing into a single picture.
  iPhones have no app: the website goes on the Home Screen and opens without the browser's bars (`public/manifest.json`).
- **Phone and computer.** On a phone, every question has its own screen. From a width of 1,024 pixels on, all questions are
  in one column next to the map.
- **New filters** appear by themselves, in their section and with a flag in the street. For a drawing of its own, add the
  filter to `DRAWN` in `wishes.ts` and its place to `LEFT` or `RIGHT` in `rules.ts`.
- **All numbers of an area** are on its page, in closed sections. A number is green if it is among the best quarter of all
  wards, and orange among the worst. Facts such as origin have no colour. From there, a number can become a wish or colour the
  map.
- **The next area opens where you were reading.** All areas share one remembered place, see `Screen` in `parts.tsx`. It is the
  topic at the top, not the distance, because lists such as the schools differ in length. Open sections and a chosen group
  stay as well, and on a computer a tap on the map only changes the area of the page that is open.
- **Numbers that make a whole**, such as ages, religions or types of homes, are one picture for each topic: 20 people or homes,
  mixed as they are in the area, or a pie chart. The exact shares stand below, next to those of all areas together. Groups
  differ by more than their colour, for example by clothes, front doors or landmarks. Apart from ethnic groups, what
  somebody looks like has nothing to do with their group, so no picture links a look to a job or a degree.
- **A new topic** needs an entry in `wholes` in [metrics.yaml](../pipeline/metrics.yaml), and in `twenty.ts` either what
  stands behind the people (`BEHIND`) or a drawing for each part (`THINGS`). A test finds every part that nobody can draw.
- **Colours on the map.** The darker the green, the fewer wishes an area misses: none, 1, 2, 3, 4, or 5 and more. With
  few wishes, the steps are bigger. Without a must-have it has no colour. If you choose a number instead, the map shows it in
  violet, in five steps with about the same number of areas in each. Shares of homes, minutes and changes have round limits
  instead. Changes have two colours that meet at zero.
- **Compare** any two areas or boroughs. You choose each by name or on the map. Both are in the address, so "back" and
  links work.
- **Left out to keep it simple:** more than two stations, and trips over 90 minutes. The preview has both.
- **Homes for sale** are only in the developer version, and only while `beelive homes` runs. The normal build doesn't even
  have the code for it.
- **Your choices** stay on your device. There are no accounts. Only the map in the background is loaded from somewhere else. If
  that service doesn't answer, the coloured areas are still there.

## The pipeline

Every source has a `run(con)` that gets a DuckDB connection, saves a table and returns the date of its data.
There are two kinds of tables:

| Folder | Columns | Use it for |
|---|---|---|
| `tables/neighbourhood/` | `lsoa, metric, num, den` | Anything that adds up. An area's value is the sum of `num` divided by the sum of `den`, which works for shares, rates and averages |
| `tables/area/` | `level, area, metric, value` | Anything that doesn't, such as middle prices. The source works it out per ward and borough |

A ward without a figure of its own shows the one of its borough, and the app marks it.

**To add a filter:**

1. Add `pipeline/sources/<name>.py` and put its name in the list in [cli.py](../pipeline/cli.py).
2. Describe the source and its filters in [metrics.yaml](../pipeline/metrics.yaml).
3. Run `uv run beelive data <name>`, `uv run beelive build` and `uv run pytest`, then look at it with
   `uv run beelive preview`.

## What the app loads

| File | Content |
|---|---|
| `metrics.json` | The filter catalogue: names, help texts, choices, units, sources, dates and credit lines. `wholes` has the topics whose numbers add up to 100%, and `average` the share of each of them in all areas together |
| `wards.json`, `boroughs.json` | One list per metric, or per choice (`outstanding_primary_2` for 2+ schools, `rent_3` for 3 bedrooms), in the same order as `id`. `null` means no data. `centre` is a point inside the area, for its pin on the map. Wards also have their main postcode district, for the links to property portals |
| `wards.geojson`, `boroughs.geojson` | Outlines for the map |
| `sold_homes.json` | Homes sold per ward, type, building period, number of rooms, £25k price step and 10 m² size step. From it the app finds the typical price of any mix of homes, what size a budget buys, and how many are sold per year |
| `stations.json`, `commute/<station>.json` | Minutes between home and one station, per ward and borough: for the fastest way, with at most one change, and direct. `null` means that there is no such way |
| `schools.json` | State schools with results and Ofsted grade. `near` has the wards around each school, and how many of 100 homes there are close to it |

## How the trickier numbers work

- **Measured where people live.** Distances to schools, parks, stations and shops are taken at every postcode and
  averaged by households. A big park or industrial estate doesn't distort a ward.
- **Today's money.** Older sales are moved to the newest month with the official house price index of that borough
  and type of home.
- **Average, or all areas together?** Next to a single number we show the ward in the middle: half of all wards have more,
  half have less. For parts of a whole that doesn't work, because the middle wards of all parts don't add up to 100%. So
  there we show the share in all areas together, such as 47% White British. In the ward in the middle it is 53%.
- **Typical price.** Half of the homes you want cost less, half cost more. This needs the size of each home, which is
  only published for sales up to October 2024. So we take five years of sales and convert them to today's money. In the
  middle borough the result is within 2% of what homes of that type sold for lately.
- **Bedrooms.** Sold prices don't have them, but energy certificates have rooms: 3 rooms count as 2 bedrooms, 4 or 5 as
  3, 6 or 7 as 4, 8 or more as 5. New homes come without rooms. They get the usual number for modern homes of the same
  type and floor area.
- **Building period.** The assessor of the energy certificate estimates it in steps, such as "before 1900" and "1900 to
  1929". For homes since the war that works well, but nearly half of the Victorian homes got "1900 to 1929". Council tax
  records are better, but only say how many homes of each age a neighbourhood has. So a home from before 1950 gets the
  age that is most likely given both. That should be right for 85 of 100 such homes, compared with 67 if we trusted the
  certificates. Homes without an estimate are nearly all new ones with a certificate from the builder, and count as
  newer.
- **Georgian streets.** Every open source puts all homes from before 1900 into one group. But most well-kept buildings
  from before 1850 are listed, so we count listed buildings within 500 metres. The areas with the most are indeed
  known for their Georgian streets, such as Marylebone, Bloomsbury and Barnsbury, while late Victorian Forest Gate has
  hardly any. Old market towns and villages have many too. Tombs, monuments and telephone boxes are on the list as
  well, but don't count.
- **Size for your money.** Sizes are the floor areas on the energy certificates. To say what 120 m² cost in an area, we
  take the 50 sales closest in size and scale them to 120 m². What £800,000 buys is then the biggest size that costs no
  more, so the two numbers always agree. "70+ m²" means that hardly any bigger homes are sold there. We tested this by
  hiding half of the sales: the price was right on average, and in 9 of 10 wards within about 10% for houses and 15%
  for flats.
- **Price change.** Each type of home has its own, because they differ: in the middle borough semis gained 11% in five
  years, while flats stood still. The official index only exists per borough. For a ward we add what the same homes
  gained or lost, compared with the rest of the borough, each time they were resold, for houses and flats apart. A ward
  with few resales stays close to its borough. The index jumps by about 1% from month to month, so we compare averages
  of three months and show whole percents.
- **Commute.** Measured on the way home, leaving a station between 17:30 and 18:30 on a Tuesday, by train, Tube, DLR,
  tram, bus and on foot. The number is the middle one of all departures in that hour. 18 rural wards have none: for
  most homes there, the station is too far to walk and hardly any bus runs at that time.
- **Direct, or one change.** Here at least half of the homes need such a way, and the minutes are those of the home in the
  middle. You walk at most 15 minutes at each end. With 30, as for the fastest way, 642 wards would be direct from Kings
  Cross instead of 348, many of them only because of a long walk to another station.
- **Noise.** "Away from traffic noise" comes from the deprivation index: the share of residents with less than 55
  decibels outside from all public roads, railways and airports. For trains and planes alone we look at the noise maps
  ourselves: a home counts as noisy if its loudest outside wall gets that much, the way Defra counts too.
- **Floods.** A home counts if the chance of a flood is 1% or more in any year. The Environment Agency calls this a
  medium or high risk. For rivers and the sea it says how many homes in each postcode are at risk, and we add them up.
- **Planned homes.** London's councils report every new home and its state. We count the ones that have permission or
  are being built, take off the homes that go for them, and compare the result with the homes in today's council tax
  records. The census of 2021 is too old for that: Wembley Park has more than three times as many homes now.
- **More people with a degree.** Some neighbourhoods were split or merged between the two censuses. An official list says
  which old and new ones belong together.
- **Homes in a close.** We put all public roads into one network and look for streets that connect to the rest in only
  one place. Nobody drives through those. A home belongs to the nearest street within 100 metres.
- **Woods, rivers and lakes.** We measure the distance to their outline. A wood counts from 4 hectares and a lake from
  1 hectare on, by its real area, so that a strip of trees along a road doesn't.
- **Homes for sale in a ward.** Most adverts name a street but no postcode, and many streets run through several wards.
  But GetMovely searches in a circle and says how far each home is from its middle. So the home is on a bit of its street
  that is just as far away, and we look whether that bit is in the ward. If both is possible, both wards show the home as
  "maybe in the next ward". A web page can't ask GetMovely itself, so the app asks `beelive homes`, and the preview its
  own server. They answer only pages on the same computer.
- **Schools.** Results are averages over three years, because a single year group is small. Ofsted's old grades, new
  report cards and short inspections become one scale from 1 (poor) to 4 (outstanding).

## How we know the numbers are right

`uv run pytest` compares them with figures that others have published or that were worked out separately:

| Data | Compared with |
|---|---|
| Census | The totals the census itself publishes for five boroughs |
| Commute | 20 train journeys, 8 published by train companies and route planners and 12 worked out separately from the timetable. From home it must take a walk and a short wait longer. 13 well-known trips must be direct, or not |
| Noise | Defra's own count of people with railway noise in and around London. "Quiet" must be rare below Heathrow's flight paths |
| Floods | The official shares of six boroughs for rivers and the sea. Once, by hand, all 62: within 1 point |
| Planned homes, growth areas | Places with well-known building sites. Once, by hand, calculated a second time in another way |
| More people with a degree | The shares that the census of 2011 published for five boroughs. Once, by hand, for all that existed then |
| Homes in a close | A small street plan made for the test, and two wards that are known for their cul-de-sacs or for their long streets |
| Prices | Sales in five Kingston wards, worked out separately before the pipeline existed. The typical price must agree with the newest sales |
| Bedrooms | The census: the shares of homes with 2+, 3+ and 4+ bedrooms must be within 10 points |
| Building period | Council tax records of all homes: wards with many Edwardian homes must also sell many, and so on for every age. Four areas with a well-known history. Once, by hand, 11,800 London buildings on old Ordnance Survey maps: council tax records fit them best |
| Sizes | The English Housing Survey: sold flats and houses must have its average size, within 10% |
| Homes for sale | Once, by hand: agents' own websites, and homes whose postcode we know, see [data sources](data-sources.md#homes-for-sale) |
| Everything | Every area has a number, or the catalogue says why not, and it is in a sensible range |

**The example search.** The tests of data and app use the same one, and it is behind the link "Try an example" in the preview.
Somebody wants a house with 3 or more bedrooms for up to £700,000, where prices don't fall. It should be at most 45 minutes
from Kings Cross by public transport, with an outstanding primary school nearby and good results in general, in quiet streets
and close to a park. The budget and the way home are must-haves. 90 wards have both, 13 of them fit all 7 wishes, and 29 miss
one.

**New numbers every month.** On the 12th, [GitHub](../.github/workflows/data.yml) loads the sources that change, runs the same
checks and puts the new tables into `main`. From there they go online like every other change. If a source doesn't answer or
a check fails, nothing changes, and GitHub sends an email. The job has the only key that may write to `main` without a pull
request.

## How it gets online

```
pull request → checks → main → image with app and numbers → muffin-deployment → https://beelive.rafiki.guru
```

- **[Checks](../.github/workflows/checks.yml)** run for every pull request: the numbers, the rules behind the app, a walk
  through it in Chrome and in Safari's engine, the image that goes online, and the files of the apps for phones.
- **[Website](../.github/workflows/website.yml)** runs for every change in `main`. It builds one image with the app and its
  numbers, so that they always fit together, and sends the same signal to
  [muffin-deployment](https://github.com/gururafiki/muffin-deployment) as Muffin's repositories. The server starts the new
  version before it stops the old one. The run turns green when the new version answers at its address.
- **[Android app](../.github/workflows/android.yml)** runs for every change of `app/` in `main`. It builds and signs the app, waits for
  the website, walks through the app on an emulated phone, and only then publishes it. The newest one is always at
  [releases/latest/download/beelive.apk](https://github.com/gururafiki/beelive/releases/latest/download/beelive.apk).
- **The server is never changed by hand.** Address and service are part of `muffin-deployment`. BeeLive stores nothing there,
  so there is nothing to back up.
- **Nobody is counted.** Cloudflare would add its statistics to every page. The pages forbid that in
  [nginx.conf](../deploy/nginx.conf), and the check below notices it.
- **To go back,** revert the change with a pull request. A version that doesn't start never replaces the old one.

Is everything fine online? `node deploy/check.mjs https://beelive.rafiki.guru`
