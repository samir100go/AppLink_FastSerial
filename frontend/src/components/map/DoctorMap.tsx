"use client";

/*
  The map itself: the free map pictures, the blue "you are here" dot, one pin per
  doctor, and + / − zoom buttons. Doctors that match the filters get red numbered
  pins (numbered by distance, 1 = the nearest); the rest get smaller light-peach pins.
*/
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import type { Doctor } from "@/data/doctorTypes";
import { words } from "@/data/words";
import { PATIENT_SPOT, loadMapStyle } from "@/lib/mapSetup";

type MapLibreModule = typeof import("maplibre-gl");

export type MapPin = {
  doctor: Doctor;
  number: number | null; // 1 = the nearest matching doctor, 2 = the next…; null if the filters hide this doctor
};

type DoctorMapProps = {
  pins: MapPin[];
  selectedId: string | null;
  onPinTap: (doctorId: string) => void;
  onEmptyTap: () => void; // a tap on the map itself, away from any pin
};

// Space (in pixels) kept clear around the pins when the map first frames them:
// room for the List button at the top and the preview card at the bottom
const FRAME_PADDING = { top: 110, bottom: 200, left: 40, right: 40 };

// Loads the map tool only in the browser (it can't run on the server)
async function loadMapLibre(): Promise<MapLibreModule> {
  const loaded = await import("maplibre-gl");
  return (loaded as unknown as { default?: MapLibreModule }).default ?? loaded;
}

// Builds the look of one pin: a red numbered circle, or a smaller light-peach one; bigger when selected
function buildPinElement(pin: MapPin, selected: boolean): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", words.map.pinLabel(pin.number, pin.doctor.name));
  button.style.cssText = `padding:0;border:0;background:none;cursor:pointer;z-index:${selected ? 3 : pin.number ? 2 : 1}`;

  const dot = document.createElement("span");
  const matches = pin.number !== null;
  const size = matches ? (selected ? 36 : 28) : selected ? 26 : 20;
  dot.style.cssText = [
    `display:flex;align-items:center;justify-content:center;box-sizing:border-box;border-radius:50%`,
    `width:${size}px;height:${size}px`,
    matches ? "background:#b94e36;color:#fff;border:2px solid #fff" : "background:#f8e1d8;border:2px solid #e7b3a2",
    selected ? "box-shadow:0 0 0 3px #1d1f1e,0 2px 8px rgba(0,0,0,.35)" : "box-shadow:0 1px 4px rgba(0,0,0,.3)",
    `font:600 ${selected ? 14 : 12}px var(--font-geist-sans),sans-serif`,
  ].join(";");
  if (matches) dot.textContent = String(pin.number);
  button.appendChild(dot);
  return button;
}

// Builds the blue "you are here" dot
function buildYouAreHereElement(): HTMLDivElement {
  const dot = document.createElement("div");
  dot.title = words.map.youAreHere;
  dot.setAttribute("aria-label", words.map.youAreHere);
  dot.style.cssText =
    "width:16px;height:16px;box-sizing:border-box;border-radius:50%;background:#1a73e8;border:3px solid #fff;" +
    "box-shadow:0 0 0 6px rgba(26,115,232,.2),0 1px 3px rgba(0,0,0,.3)";
  return dot;
}

// The map, with its pins and zoom buttons
export function DoctorMap({ pins, selectedId, onPinTap, onEmptyTap }: DoctorMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const libRef = useRef<MapLibreModule | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const framedRef = useRef<string | null>(null); // which doctors the map was last framed around
  // Goes up by one each time a map is created (e.g. again after coming back from a reviews page),
  // so the pins are drawn on the new map
  const [mapVersion, setMapVersion] = useState(0);
  const [failed, setFailed] = useState(false);

  const handlePinTap = useEffectEvent(onPinTap);
  const handleEmptyTap = useEffectEvent(onEmptyTap);

  // Frames the map so every pin and the "you are here" dot are in view (gliding there if `animate`)
  const frameAllPins = useEffectEvent((animate: boolean) => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib) return;
    const bounds = new lib.LngLatBounds([PATIENT_SPOT.lng, PATIENT_SPOT.lat], [PATIENT_SPOT.lng, PATIENT_SPOT.lat]);
    for (const pin of pins) {
      if (pin.doctor.position) bounds.extend([pin.doctor.position.lng, pin.doctor.position.lat]);
    }
    map.fitBounds(bounds, { padding: FRAME_PADDING, animate, maxZoom: 15 });
    framedRef.current = pins.map((pin) => pin.doctor.id).join(",");
  });

  // Creates the map once, when the map screen opens; removes it when it closes
  useEffect(() => {
    let cancelled = false;
    let resizeWatcher: ResizeObserver | null = null;

    // Loads the map tool and the map look, then draws the map
    async function start() {
      try {
        const [lib, style] = await Promise.all([loadMapLibre(), loadMapStyle()]);
        if (cancelled || !containerRef.current) return;
        libRef.current = lib;
        const map = new lib.Map({
          container: containerRef.current,
          style,
          center: [PATIENT_SPOT.lng, PATIENT_SPOT.lat],
          zoom: 12.6,
          attributionControl: { compact: true },
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
        });
        map.touchZoomRotate.disableRotation();
        mapRef.current = map;
        new lib.Marker({ element: buildYouAreHereElement() }).setLngLat([PATIENT_SPOT.lng, PATIENT_SPOT.lat]).addTo(map);
        map.on("click", () => handleEmptyTap());
        frameAllPins(false);
        resizeWatcher = new ResizeObserver(() => map.resize());
        resizeWatcher.observe(containerRef.current);
        setMapVersion((version) => version + 1);
      } catch {
        if (!cancelled) setFailed(true);
      }
    }
    start();

    return () => {
      cancelled = true;
      resizeWatcher?.disconnect();
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  // A different set of doctors on the same map (computers: FastSerial AI moved the list from heart to kidney
  // doctors): glide to frame the new pins. Filter changes keep the same doctors, so the map doesn't move.
  const doctorIds = pins.map((pin) => pin.doctor.id).join(",");
  useEffect(() => {
    if (mapVersion === 0 || framedRef.current === doctorIds) return;
    frameAllPins(true);
  }, [mapVersion, doctorIds]);

  // Draws the pins whenever a new map is created, or the filters or the selected pin change
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (mapVersion === 0 || !map || !lib) return;
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = pins.flatMap((pin) => {
      const position = pin.doctor.position;
      if (!position) return [];
      const element = buildPinElement(pin, pin.doctor.id === selectedId);
      element.addEventListener("click", (event) => {
        event.stopPropagation();
        handlePinTap(pin.doctor.id);
      });
      return [new lib.Marker({ element }).setLngLat([position.lng, position.lat]).addTo(map)];
    });

    // If the selected pin would sit under the preview card or the top buttons, slide the map to show it
    const selected = pins.find((pin) => pin.doctor.id === selectedId)?.doctor.position;
    if (selected) {
      const point = map.project([selected.lng, selected.lat]);
      const height = map.getContainer().clientHeight;
      if (point.y > height - FRAME_PADDING.bottom || point.y < FRAME_PADDING.top) {
        map.easeTo({ center: [selected.lng, selected.lat], duration: 400 });
      }
    }
  }, [mapVersion, pins, selectedId]);

  return (
    <div className="absolute inset-0">
      {/* Full width and height (not "absolute"): the map tool's own styles make this box "relative" */}
      <div ref={containerRef} className="h-full w-full" />

      {failed && (
        <div className="absolute inset-x-6 top-1/3 rounded-xl bg-white p-4 text-center text-[14px] text-muted shadow">
          {words.map.loadFailed}
        </div>
      )}

      <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label={words.map.zoomIn}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-xl leading-none shadow-sm active:bg-quote"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label={words.map.zoomOut}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-xl leading-none shadow-sm active:bg-quote"
        >
          −
        </button>
      </div>
    </div>
  );
}
