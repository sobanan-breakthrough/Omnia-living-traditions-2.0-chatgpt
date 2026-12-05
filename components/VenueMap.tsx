'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import type * as Leaflet from 'leaflet';
import 'leaflet/dist/leaflet.css';

export type MapVenue = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  eventIds: string[];
  eventTitles: string[];
};

type VenueMapProps = {
  venues: MapVenue[];
  selectedVenueId: string | null;
  focusRequest: number;
  onSelect: (venueId: string) => void;
};

/** Raster-only, explicitly mounted by the parent after map consent. */
export default function VenueMap({ venues, selectedVenueId, focusRequest, onSelect }: VenueMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const libraryRef = useRef<typeof Leaflet | null>(null);
  const markersRef = useRef(new Map<string, Leaflet.Marker>());
  const selectRef = useRef(onSelect);
  const boundsSignatureRef = useRef('');
  const [ready, setReady] = useState(false);
  const [initialisationError, setInitialisationError] = useState(false);
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    selectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    let cancelled = false;
    let localMap: Leaflet.Map | null = null;
    const ownedMarkers = markersRef.current;

    void import('leaflet').then((L) => {
      if (cancelled || !containerRef.current) return;
      libraryRef.current = L;
      const map = L.map(containerRef.current, {
        center: [51.5074, -0.1278],
        zoom: 10,
        scrollWheelZoom: false,
        keyboard: true,
        zoomControl: true,
        attributionControl: true,
      });
      localMap = map;
      mapRef.current = map;
      map.attributionControl.setPrefix(false);
      // Browser requests retain their normal Referer. No tile prefetch or offline cache.
      const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        minZoom: 2,
        maxZoom: 19,
        detectRetina: false,
        updateWhenIdle: true,
        keepBuffer: 1,
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>',
      });
      tiles.on('tileerror', () => {
        if (!cancelled) setTileError(true);
      });
      tiles.addTo(map);
      L.control.scale({ imperial: false }).addTo(map);
      setReady(true);
      window.requestAnimationFrame(() => {
        if (!cancelled) map.invalidateSize();
      });
    }).catch(() => {
      if (!cancelled) setInitialisationError(true);
    });

    return () => {
      cancelled = true;
      ownedMarkers.clear();
      localMap?.remove();
      mapRef.current = null;
      libraryRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const L = libraryRef.current;
    if (!ready || !map || !L) return;
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current.clear();

    for (const venue of venues) {
      const count = venue.eventIds.length;
      const label = `${venue.name}: ${count} ${count === 1 ? 'gathering' : 'gatherings'}. Select to view in the list.`;
      const marker = L.marker([venue.lat, venue.lng], {
        title: label,
        alt: label,
        keyboard: true,
        riseOnHover: true,
        icon: L.divIcon({
          className: 'om-venue-marker',
          html: `<span class="om-map-pin"><span>${count}</span></span>`,
          iconSize: [36, 44],
          iconAnchor: [18, 43],
          popupAnchor: [0, -38],
        }),
      });

      // Source-provided names and titles enter the DOM only as text, never HTML.
      const content = document.createElement('div');
      content.className = 'om-map-popup';
      const title = document.createElement('strong');
      title.textContent = venue.name;
      content.appendChild(title);
      const summary = document.createElement('p');
      summary.textContent = `${count} ${count === 1 ? 'gathering' : 'gatherings'} at this venue`;
      content.appendChild(summary);
      const list = document.createElement('ul');
      venue.eventTitles.slice(0, 3).forEach((eventTitle) => {
        const item = document.createElement('li');
        item.textContent = eventTitle;
        list.appendChild(item);
      });
      content.appendChild(list);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'om-map-popup-button';
      button.textContent = 'View gatherings in the list';
      button.addEventListener('click', () => selectRef.current(venue.id));
      content.appendChild(button);
      marker.bindPopup(content, { maxWidth: 265, minWidth: 190, autoPan: true });
      marker.on('click', () => selectRef.current(venue.id));
      marker.addTo(map);
      const element = marker.getElement();
      element?.setAttribute('aria-label', label);
      element?.setAttribute('role', 'button');
      if (element) {
        element.tabIndex = 0;
        element.addEventListener('keydown', (event) => {
          if (event.key === ' ') {
            event.preventDefault();
            marker.openPopup();
            selectRef.current(venue.id);
          }
        });
      }
      markersRef.current.set(venue.id, marker);
    }

    const signature = venues.map((venue) => `${venue.id}:${venue.lat}:${venue.lng}`).join('|');
    if (venues.length && signature !== boundsSignatureRef.current) {
      boundsSignatureRef.current = signature;
      const bounds = L.latLngBounds(venues.map((venue) => [venue.lat, venue.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: venues.length === 1 ? 15 : 12, animate: false });
    }
  }, [ready, venues]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    markersRef.current.forEach((marker, id) => {
      const selected = id === selectedVenueId;
      marker.getElement()?.classList.toggle('is-selected', selected);
      marker.getElement()?.setAttribute('aria-pressed', selected ? 'true' : 'false');
      marker.setZIndexOffset(selected ? 500 : 0);
    });
    if (selectedVenueId && focusRequest > 0) {
      const selected = markersRef.current.get(selectedVenueId);
      if (selected) {
        map.panTo(selected.getLatLng(), { animate: false });
        selected.openPopup();
      }
    }
  }, [ready, selectedVenueId, focusRequest, venues]);

  return (
    <div className="om-raster-map">
      <div ref={containerRef} className="om-leaflet-canvas" role="region" aria-label="Map of published gathering venues. Markers show the number of gatherings at each venue." />
      {!ready && !initialisationError && (
        <div className="om-map-loading" role="status">
          <Loader2 size={19} className="om-spinner" />
          <span>Opening the venue map…</span>
        </div>
      )}
      {(initialisationError || tileError) && (
        <div className="om-map-error" role="status">
          <AlertCircle size={16} />
          <span>{initialisationError ? 'The map could not be opened. The gathering list and venue addresses remain available.' : 'Some map tiles could not be loaded. Use the gathering list and published venue addresses.'}</span>
        </div>
      )}
      {ready && !initialisationError && (
        <div className="om-map-legend"><span className="om-map-legend-dot" />{venues.length} known {venues.length === 1 ? 'venue' : 'venues'} · Marker numbers show gatherings</div>
      )}
    </div>
  );
}
