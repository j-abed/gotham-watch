#!/usr/bin/env bash
# Build MVT for Manhattan building footprints with Tippecanoe.
# Prerequisites: GDAL (ogr2ogr), tippecanoe, NYC building GeoJSON (or Shapefile).
#
# 1) Download building footprints from NYC Open Data (GeoPackage or Shapefile).
# 2) Clip to Manhattan with ogr2ogr -spat or a borough polygon.
# 3) Optionally join attributes (e.g. PLUTO) before tiling.
#
# Example (adjust paths):
#   ogr2ogr -f GeoJSONSeq -t_srs EPSG:4326 manhattan_buildings.geojsonseq \
#     -spat -74.05 40.68 -73.92 40.89 buildings_clipped.gpkg buildings
#
#   tippecanoe -o manhattan_buildings.mbtiles -Z10 -z16 --drop-densest-as-needed \
#     --extend-zooms-if-still-dropping --layer=buildings --force manhattan_buildings.geojsonseq
#
# Serve mbtiles with tileserver-gl or upload to static + TileJSON, then set in .env:
#   VITE_BUILDINGS_TILEJSON_URL=https://your.cdn/manhattan.json
#   VITE_BUILDINGS_SOURCE_LAYER=buildings
#   VITE_BUILDINGS_HEIGHT_FIELD=height

set -euo pipefail
echo "This script documents the Tippecanoe pipeline; edit paths and uncomment commands to run."
