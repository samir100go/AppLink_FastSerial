/*
  Map settings: the sample "you are here" spot, and the map's look.
  The map pictures come from OpenFreeMap (free, no account or key needed),
  recoloured with the soft colours from the ProthomSerial template.
*/
import type { StyleSpecification } from "maplibre-gl";
import type { MapPosition } from "@/data/doctorTypes";

// The sample "you are here" spot in Mohakhali (the distances on the doctor cards are measured from here)
export const PATIENT_SPOT: MapPosition = { lat: 23.7795, lng: 90.401 };

// The free map style we start from
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

// The template's map colours
const COLORS = {
  land: "#f5f3ef",
  urban: "#efece6",
  park: "#c8e9c3",
  wood: "#bfe3b8",
  water: "#9fd4f5",
  building: "#e8e5e0",
  buildingLine: "#dcd8d1",
  road: "#ffffff",
  roadEdge: "#dadce0",
  mainRoad: "#fde293",
  mainRoadEdge: "#f1c25b",
  text: "#5f6368",
};

// Downloads the free map style and recolours it to match the app
export async function loadMapStyle(): Promise<StyleSpecification> {
  const response = await fetch(STYLE_URL);
  if (!response.ok) throw new Error(`Couldn't load the map style (${response.status})`);
  const style = (await response.json()) as StyleSpecification;
  const byRoadClass = ["get", "class"];

  for (const layer of style.layers) {
    const sourceLayer = "source-layer" in layer ? (layer["source-layer"] ?? "") : "";
    const id = layer.id;
    const paint = ((layer as { paint?: Record<string, unknown> }).paint ??= {});

    if (layer.type === "background") {
      paint["background-color"] = COLORS.land;
    } else if (sourceLayer === "water" && layer.type === "fill") {
      paint["fill-color"] = COLORS.water;
      delete paint["fill-pattern"];
    } else if (sourceLayer === "waterway" && layer.type === "line") {
      paint["line-color"] = COLORS.water;
    } else if ((sourceLayer === "park" || sourceLayer === "landcover") && layer.type === "fill") {
      paint["fill-color"] = /wood|forest/.test(id) ? COLORS.wood : COLORS.park;
      paint["fill-opacity"] = 1;
      delete paint["fill-pattern"];
    } else if (sourceLayer === "landuse" && layer.type === "fill") {
      paint["fill-color"] = /park|grass|cemetery|pitch|stadium/.test(id) ? COLORS.park : COLORS.urban;
      delete paint["fill-pattern"];
    } else if (sourceLayer === "building" && layer.type === "fill") {
      paint["fill-color"] = COLORS.building;
      paint["fill-outline-color"] = COLORS.buildingLine;
    } else if (sourceLayer === "building" && layer.type === "fill-extrusion") {
      paint["fill-extrusion-color"] = COLORS.building;
      paint["fill-extrusion-opacity"] = 0.6;
    } else if (sourceLayer === "transportation" && layer.type === "line" && !/rail|path|ferry|aerial|pier|transit/.test(id)) {
      const isEdge = /casing/.test(id);
      paint["line-color"] = [
        "match",
        byRoadClass,
        ["motorway", "trunk", "primary"],
        isEdge ? COLORS.mainRoadEdge : COLORS.mainRoad,
        isEdge ? COLORS.roadEdge : COLORS.road,
      ];
    } else if (layer.type === "symbol" && layer.layout && "text-field" in layer.layout) {
      paint["text-color"] = /water/.test(id) ? "#4a8fc2" : /park/.test(id) ? "#3c8a4a" : COLORS.text;
      paint["text-halo-color"] = "#ffffff";
      paint["text-halo-width"] = 1.2;
    }
  }
  return style;
}
