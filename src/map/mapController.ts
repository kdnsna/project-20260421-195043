import L from 'leaflet';
import { CENTER, CATEGORIES, getTimeForMode } from '../data/pois';
import type { POI, TravelMode } from '../data/pois';

// Fix Leaflet default icon path issue with bundlers
// eslint-disable-next-line @typescript-eslint/no-explicit-any
delete (L.Icon.Default.prototype as any)._getIconUrl;

const ISOCHRONE_COLORS = {
  15: 'rgba(16, 185, 129, 0.18)',
  30: 'rgba(16, 185, 129, 0.14)',
  45: 'rgba(6, 182, 212, 0.14)',
  60: 'rgba(59, 130, 246, 0.14)',
  75: 'rgba(59, 130, 246, 0.11)',
  90: 'rgba(99, 102, 241, 0.12)',
  105: 'rgba(139, 92, 246, 0.11)',
  120: 'rgba(139, 92, 246, 0.09)',
  135: 'rgba(217, 70, 239, 0.11)',
  150: 'rgba(217, 70, 239, 0.09)',
  165: 'rgba(236, 72, 153, 0.11)',
  180: 'rgba(236, 72, 153, 0.09)',
  195: 'rgba(249, 115, 22, 0.11)',
  210: 'rgba(249, 115, 22, 0.09)',
  225: 'rgba(234, 88, 12, 0.11)',
  240: 'rgba(220, 38, 38, 0.09)',
} as const;

const ISOCHRONE_STROKES = {
  15: '#10b981',
  30: '#10b981',
  45: '#06b6d4',
  60: '#3b82f6',
  75: '#3b82f6',
  90: '#6366f1',
  105: '#8b5cf6',
  120: '#8b5cf6',
  135: '#d946ef',
  150: '#d946ef',
  165: '#ec4899',
  180: '#ec4899',
  195: '#f97316',
  210: '#f97316',
  225: '#ea580c',
  240: '#dc2626',
} as const;

const ISOCHRONE_RADII_KM: Record<number, number> = {
  15:  21,
  30:  43,
  45:  64,
  60:  85,
  75:  107,
  90:  128,
  105: 149,
  120: 170,
  135: 191,
  150: 213,
  165: 234,
  180: 255,
  195: 277,
  210: 298,
  225: 319,
  240: 340,
};

function getRadiusKm(minutes: number): number {
  return ISOCHRONE_RADII_KM[minutes] || 0;
}

export class MapController {
  private map: L.Map | null = null;
  private isochroneLayers: L.LayerGroup = L.layerGroup();
  private poiLayers: L.LayerGroup = L.layerGroup();
  private centerMarker: L.Marker | null = null;
  private onPoiClickCallback: ((poi: POI) => void) | null = null;

  init(containerId: string): void {
    const container = document.getElementById(containerId);
    if (!container) return;

    this.map = L.map(containerId, {
      center: [CENTER.lat, CENTER.lng],
      zoom: 12,
      zoomControl: true,
      attributionControl: false,
    });

    // 高德瓦片（无需 key）
    L.tileLayer(
      'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}',
      {
        subdomains: '1234',
        maxZoom: 18,
        minZoom: 9,
      }
    ).addTo(this.map);

    this.isochroneLayers.addTo(this.map);
    this.poiLayers.addTo(this.map);

    // 中心点标记
    const centerIcon = L.divIcon({
      className: 'custom-center-marker',
      html: `<div class="center-pin"><div class="center-pin-inner"></div><div class="center-pin-ring"></div></div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });
    this.centerMarker = L.marker([CENTER.lat, CENTER.lng], { icon: centerIcon, zIndexOffset: 1000 }).addTo(this.map);
    this.centerMarker.bindTooltip(CENTER.name, {
      permanent: true,
      direction: 'top',
      offset: [0, -18],
      className: 'center-tooltip',
    });
  }

  drawIsochrones(maxMinutes: number, options: { fit?: boolean } = {}): void {
    this.isochroneLayers.clearLayers();
    if (!this.map) return;

    const ranges = [15, 30, 60, 90, 120, 150, 180, 210, 240].filter(r => r <= maxMinutes);

    // 从大到小画，保证内圈显示在上
    for (let i = ranges.length - 1; i >= 0; i--) {
      const minutes = ranges[i];
      const radiusKm = getRadiusKm(minutes);
      if (radiusKm <= 0) continue;

      const circle = L.circle([CENTER.lat, CENTER.lng], {
        radius: radiusKm * 1000,
        fillColor: ISOCHRONE_COLORS[minutes as keyof typeof ISOCHRONE_COLORS] || 'rgba(0,0,0,0.1)',
        fillOpacity: 1,
        color: ISOCHRONE_STROKES[minutes as keyof typeof ISOCHRONE_STROKES] || '#999',
        weight: minutes === maxMinutes ? 2.5 : 1.2,
        dashArray: minutes <= 30 ? undefined : '8, 6',
      });

      // 时间标签放在右上45度
      const angle = -40;
      const rad = (angle * Math.PI) / 180;
      const offsetLat = (radiusKm / 111) * Math.cos(rad);
      const offsetLng = (radiusKm / (111 * Math.cos((CENTER.lat * Math.PI) / 180))) * Math.sin(rad);

      const label = L.marker([CENTER.lat + offsetLat, CENTER.lng + offsetLng], {
        icon: L.divIcon({
          className: 'isochrone-label',
          html: `<span class="isochrone-label-text" style="color:${ISOCHRONE_STROKES[minutes as keyof typeof ISOCHRONE_STROKES]};border-color:${ISOCHRONE_STROKES[minutes as keyof typeof ISOCHRONE_STROKES]}40">${minutes}′</span>`,
          iconSize: [50, 22],
          iconAnchor: [25, 11],
        }),
        interactive: false,
      });

      this.isochroneLayers.addLayer(circle);
      this.isochroneLayers.addLayer(label);
    }

    if (options.fit) {
      this.fitViewToIsochrone(maxMinutes);
    }
  }

  private fitViewToIsochrone(maxMinutes: number): void {
    if (!this.map) return;
    const radiusKm = getRadiusKm(maxMinutes);
    if (radiusKm <= 0) return;
    const bounds = L.latLng(CENTER.lat, CENTER.lng).toBounds(radiusKm * 1000 * 2.2);
    this.map.fitBounds(bounds, { padding: [30, 30], maxZoom: 14, animate: true, duration: 0.8 });
  }

  updatePois(pois: POI[], mode: TravelMode, maxMinutes: number): void {
    this.poiLayers.clearLayers();
    if (!this.map) return;

    for (const poi of pois) {
      const time = getTimeForMode(poi, mode);
      const isInRange = time <= maxMinutes;
      const catColor = CATEGORIES.find(c => c.key === poi.category)?.color || '#666';

      const iconHtml = `<div class="poi-pin ${isInRange ? 'poi-pin-active' : 'poi-pin-inactive'}" style="--pin-color:${catColor}">
        <div class="poi-pin-dot"></div>
        ${isInRange ? `<div class="poi-pin-time">${time}′</div>` : ''}
      </div>`;

      const icon = L.divIcon({
        className: 'poi-marker-container',
        html: iconHtml,
        iconSize: [28, 36],
        iconAnchor: [14, 36],
      });

      const marker = L.marker([poi.lat, poi.lng], { icon });

      if (isInRange) {
        const popupContent = `
          <div class="map-popup">
            <div class="map-popup-title">${poi.name}</div>
            <div class="map-popup-meta">${poi.category} · 约${time}分钟 · ${poi.price ?? '未知'}</div>
            <div class="map-popup-desc">${poi.description.slice(0, 50)}...</div>
            <div class="map-popup-hint">点击查看详情</div>
          </div>
        `;
        marker.bindPopup(popupContent, { offset: [0, -10], className: 'custom-popup', closeButton: false });
        marker.on('click', () => {
          this.onPoiClickCallback?.(poi);
        });
      } else {
        marker.setOpacity(0.3);
      }

      this.poiLayers.addLayer(marker);
    }
  }

  flyToPoi(poi: POI): void {
    if (!this.map) return;
    this.map.flyTo([poi.lat, poi.lng], 15, { duration: 1.0 });
  }

  resetView(): void {
    if (!this.map) return;
    this.map.flyTo([CENTER.lat, CENTER.lng], 12, { duration: 1 });
  }

  fitToMaxIsochrone(maxMinutes: number): void {
    this.fitViewToIsochrone(maxMinutes);
  }

  onPoiClick(callback: (poi: POI) => void): void {
    this.onPoiClickCallback = callback;
  }

  destroy(): void {
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }
}
