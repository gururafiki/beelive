"""Homes with noise from trains and planes (Defra and Department for Transport noise maps).

How quiet an area is overall comes from the deprivation index, which covers all roads. This is for people who want to
stay away from trains or planes in particular.

The rail map shows the average noise outside over a whole day, from 55 decibels, but without Tube, DLR and trams.
Aircraft contours exist for Heathrow, Gatwick and Stansted, from 57 decibels by day and 48 at night.
"""

from pipeline.common import TABLES, fetch, save

# This is the 2017 edition. The server of the 2022 edition blocks automated downloads. Defra sends it on request:
# environment.data.gov.uk/support
RAIL = "Rail_Noise_Lden_England_Round_3.gpkg"
DEFRA = f"https://environment.data.gov.uk/api/file/download?fileDataSetId=aac9cd75-46e3-4faa-b878-1a2512fa0878&fileName={RAIL}.zip"
AIRCRAFT = "https://assets.dft.gov.uk/publications/dxf-contours-for-specialist-user-2015/2015-dxf-contours.zip"

GRID = 10  # metres


def run(con):
    import rasterio.features
    import rasterio.transform
    import shapely

    homes = con.execute("SELECT lsoa, households, x, y FROM postcodes WHERE households > 0").df()
    # The lines of the original 10 m grid lie on coordinates that end in 5. Ours are the same, so nothing shifts.
    west, south = homes[["x", "y"]].min() // GRID * GRID - 2.5 * GRID
    east, north = homes[["x", "y"]].max() // GRID * GRID + 2.5 * GRID
    size = int((north - south) / GRID), int((east - west) / GRID)
    row, column = ((north - homes.y) // GRID).astype(int), ((homes.x - west) // GRID).astype(int)

    def loud(query):
        """Does one of these outlines touch a home? We paint them on a grid and look up the squares at each home.

        The address of a home lies inside the building, where the maps show less noise. What counts is the loudest
        outside wall, so we look at the eight squares around it too.
        """
        outlines = [bytes(shape) for (shape,) in con.execute(query).fetchall()]
        assert outlines, "no noise here, so something is wrong"
        transform = rasterio.transform.from_origin(west, north, GRID, GRID)
        grid = rasterio.features.rasterize(shapely.from_wkb(outlines), out_shape=size, transform=transform, dtype="uint8")
        return sum(grid[row + i, column + j] for i in (-1, 0, 1) for j in (-1, 0, 1)) > 0

    zip = fetch(DEFRA, f"noise/{RAIL}.zip")
    homes["rail"] = loud(f"""
        SELECT ST_AsWKB(shape)::BLOB FROM ST_Read('/vsizip/{zip}/{RAIL}')
        WHERE shape && ST_MakeEnvelope({west}, {south}, {east}, {north})
    """)
    zip = fetch(AIRCRAFT, "noise/aircraft_2015.zip")
    homes["plane"] = loud(" UNION ALL ".join(
        # Layer x1 is the outermost line, the louder ones are inside it.
        f"SELECT ST_AsWKB(ST_MakePolygon(geom))::BLOB FROM ST_Read('/vsizip/{zip}/{airport}15_{time}_ACTUAL.DXF') WHERE Layer LIKE 'x1x%'"
        for airport in ("LHR", "LGW", "STN") for time in ("DAY", "NGT")
    ))
    con.execute("CREATE TABLE home AS FROM homes")
    save(con, """
        SELECT lsoa, unnest(['rail_noise', 'plane_noise']) AS metric,
               unnest([sum(households * rail::INT), sum(households * plane::INT)])::INT AS num, sum(households)::INT AS den
        FROM home GROUP BY lsoa
    """, TABLES / "neighbourhood/noise.parquet")
    return "2017, aircraft 2015"
