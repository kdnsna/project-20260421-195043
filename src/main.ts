import {
  POIS,
  CATEGORIES,
  ISOCHRONE_RANGES,
  getTimeForMode,
} from './data/pois';
import type { POI, Category, IsochroneRange, TravelMode } from './data/pois';
import { MapController } from './map/mapController';

const mapController = new MapController();

export function initApp(): void {
  const currentMode: TravelMode = 'driving';
  let currentMaxTime: IsochroneRange = 90;
  let selectedCategories = new Set<Category>(CATEGORIES.map(c => c.key));
  let selectedPoiId: string | null = null;
  let detailOpen = false;
  let searchQuery = '';
  let selectedCity = '';
  let filterFree = false;
  let filterRating = false;

  // 提取城市列表
  const CITIES = [...new Set(POIS.map(p => {
    const match = p.address.match(/([^市]+市)/);
    return match ? match[1] : '';
  }).filter(Boolean))].sort();

  const app = document.getElementById('app');
  if (!app) return;

  app.innerHTML = `
    <div class="app-container">
      <aside class="sidebar">
        <div class="sidebar-header">
          <div class="sidebar-brand">
            <div class="brand-icon-wrap">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="url(#grad1)" stroke-width="2"><defs><linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" style="stop-color:#0f766e;stop-opacity:1" /><stop offset="100%" style="stop-color:#0ea5e9;stop-opacity:1" /></linearGradient></defs><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
            </div>
            <div>
              <h1 class="brand-title">齐鲁自驾图鉴</h1>
              <p class="brand-subtitle">以泉城为起点 · 探索齐鲁大地</p>
            </div>
          </div>
        </div>

        <div class="sidebar-body">
          <!-- 时间范围 -->
          <div class="panel">
            <div class="panel-title">
              <span>自驾时间</span>
              <span class="time-badge" id="time-badge">${currentMaxTime} 分钟</span>
            </div>
            <div class="slider-wrap">
              <input type="range" class="time-slider" id="time-slider"
                min="15" max="240" step="15" value="${currentMaxTime}"
                style="--progress: ${(currentMaxTime - 15) / 225 * 100}%">
              <div class="slider-labels">
                ${ISOCHRONE_RANGES.map(r => `<span class="slider-label ${r === currentMaxTime ? 'active' : ''}" data-val="${r}">${r}′</span>`).join('')}
              </div>
            </div>
          </div>

          <!-- 搜索 -->
          <div class="panel">
            <div class="search-box">
              <svg class="search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
              <input type="text" class="search-input" id="search-input" placeholder="搜索景点、美食、标签..." />
              <button class="search-clear" id="search-clear" title="清除">&times;</button>
            </div>
          </div>

          <!-- 分类筛选 -->
          <div class="panel">
            <div class="panel-title">
              <span>分类筛选</span>
              <button class="cat-toggle-btn" id="cat-toggle" title="全选/反选">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M4 12h16"/><path d="M12 4v16"/></svg>
              </button>
            </div>
            <div class="cat-grid" id="cat-grid">
              ${CATEGORIES.map(c => `
                <button class="cat-btn active" data-cat="${c.key}" title="${c.label}">
                  <span class="cat-icon">${c.icon}</span>
                  <span class="cat-label">${c.label}</span>
                </button>
              `).join('')}
            </div>
          </div>

          <!-- 精准筛选 -->
          <div class="panel">
            <div class="panel-title"><span>精准筛选</span></div>
            <div class="filter-row">
              <select class="filter-select" id="city-filter">
                <option value="">全部城市</option>
                ${CITIES.map(c => `<option value="${c}">${c}</option>`).join('')}
              </select>
              <button class="filter-chip ${filterFree ? 'active' : ''}" id="filter-free" title="仅显示免费">
                <span>免费</span>
              </button>
              <button class="filter-chip ${filterRating ? 'active' : ''}" id="filter-rating" title="评分4.5+">
                <span>高分</span>
              </button>
            </div>
          </div>

          <!-- 统计 -->
          <div class="panel stats-panel">
            <div class="stats-row">
              <div class="stat-item">
                <span class="stat-num" id="stat-total">${POIS.length}</span>
                <span class="stat-label">收录</span>
              </div>
              <div class="stat-item">
                <span class="stat-num" id="stat-reachable" style="color:#0f766e">-</span>
                <span class="stat-label">可达</span>
              </div>
              <div class="stat-item">
                <span class="stat-num" id="stat-percent" style="color:#8b5cf6">-</span>
                <span class="stat-label">覆盖</span>
              </div>
            </div>
          </div>

          <!-- POI 列表 -->
          <div class="panel poi-panel">
            <div class="panel-title">
              <span>推荐去处</span>
              <span class="sort-hint" id="sort-count"></span>
            </div>
            <div class="poi-list" id="poi-list"></div>
          </div>
        </div>
      </aside>

      <main class="map-wrap">
        <div id="map" class="map-el"></div>
        <div class="map-overlay-top">
          <button class="map-btn" id="btn-reset" title="回到中心">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
          </button>
          <button class="map-btn" id="btn-fit" title="适配等时圈范围">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          </button>
        </div>
        <div class="legend-bar" id="legend-bar">
          <div class="legend-item"><span class="legend-dot" style="background:#10b981"></span>0-30′</div>
          <div class="legend-item"><span class="legend-dot" style="background:#3b82f6"></span>30-60′</div>
          <div class="legend-item"><span class="legend-dot" style="background:#6366f1"></span>60-90′</div>
          <div class="legend-item"><span class="legend-dot" style="background:#8b5cf6"></span>90-120′</div>
          <div class="legend-item"><span class="legend-dot" style="background:#ec4899"></span>120-180′</div>
          <div class="legend-item"><span class="legend-dot" style="background:#dc2626"></span>180-240′</div>
        </div>
      </main>

      <!-- POI 详情浮层 -->
      <div class="poi-detail-overlay" id="poi-detail-overlay"></div>
    </div>
  `;

  // 初始化地图
  requestAnimationFrame(() => {
    mapController.init('map');
    refreshAll({ fitIsochrone: true });
  });

  // 事件绑定
  bindEvents();

  function bindEvents(): void {
    // 时间滑块
    const timeSlider = document.getElementById('time-slider') as HTMLInputElement | null;
    timeSlider?.addEventListener('input', () => {
      const val = parseInt(timeSlider.value, 10);
      currentMaxTime = val as IsochroneRange;
      timeSlider.style.setProperty('--progress', `${(val - 15) / 225 * 100}%`);
      const badge = document.getElementById('time-badge');
      if (badge) badge.textContent = `${val} 分钟`;
      document.querySelectorAll('.slider-label').forEach(el => {
        el.classList.toggle('active', parseInt(el.getAttribute('data-val') || '0', 10) === val);
      });
      refreshAll({ fitIsochrone: true });
    });

    // 搜索
    const searchInput = document.getElementById('search-input') as HTMLInputElement | null;
    const searchClear = document.getElementById('search-clear');
    searchInput?.addEventListener('input', () => {
      searchQuery = searchInput.value.trim().toLowerCase();
      searchClear?.classList.toggle('visible', searchQuery.length > 0);
      refreshAll();
    });
    searchClear?.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      searchQuery = '';
      searchClear.classList.remove('visible');
      refreshAll();
    });

    // 分类筛选
    const catGrid = document.getElementById('cat-grid');
    catGrid?.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('.cat-btn');
      if (!btn) return;
      const cat = btn.getAttribute('data-cat') as Category;
      if (!cat) return;
      if (selectedCategories.has(cat)) {
        if (selectedCategories.size > 1) {
          selectedCategories.delete(cat);
          btn.classList.remove('active');
        }
      } else {
        selectedCategories.add(cat);
        btn.classList.add('active');
      }
      refreshAll();
    });

    // 全选/反选
    document.getElementById('cat-toggle')?.addEventListener('click', () => {
      const allSelected = selectedCategories.size === CATEGORIES.length;
      if (allSelected) {
        selectedCategories = new Set([CATEGORIES[0].key]);
      } else {
        selectedCategories = new Set(CATEGORIES.map(c => c.key));
      }
      document.querySelectorAll('.cat-btn').forEach(btn => {
        const cat = btn.getAttribute('data-cat') as Category;
        btn.classList.toggle('active', selectedCategories.has(cat));
      });
      refreshAll();
    });

    // 城市筛选
    document.getElementById('city-filter')?.addEventListener('change', (e) => {
      selectedCity = (e.target as HTMLSelectElement).value;
      refreshAll();
    });

    // 免费筛选
    document.getElementById('filter-free')?.addEventListener('click', (e) => {
      filterFree = !filterFree;
      (e.currentTarget as HTMLElement).classList.toggle('active', filterFree);
      refreshAll();
    });

    // 高分筛选
    document.getElementById('filter-rating')?.addEventListener('click', (e) => {
      filterRating = !filterRating;
      (e.currentTarget as HTMLElement).classList.toggle('active', filterRating);
      refreshAll();
    });

    // 回到中心
    document.getElementById('btn-reset')?.addEventListener('click', () => {
      selectedPoiId = null;
      closeDetail();
      mapController.resetView();
    });

    // 适配范围
    document.getElementById('btn-fit')?.addEventListener('click', () => {
      mapController.fitToMaxIsochrone(currentMaxTime);
    });

    // 地图 POI 点击
    mapController.onPoiClick((poi: POI) => {
      selectedPoiId = poi.id;
      showDetail(poi);
      highlightPoiCard(poi.id);
    });

    // ESC 关闭详情
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && detailOpen) {
        closeDetail();
      }
    });
  }

  function applyFilters(pois: POI[]): POI[] {
    let result = pois;

    // 分类
    result = result.filter(p => selectedCategories.has(p.category));

    // 搜索
    if (searchQuery) {
      result = result.filter(p =>
        p.name.toLowerCase().includes(searchQuery) ||
        p.description.toLowerCase().includes(searchQuery) ||
        p.tags.some(t => t.toLowerCase().includes(searchQuery)) ||
        p.address.toLowerCase().includes(searchQuery)
      );
    }

    // 城市
    if (selectedCity) {
      result = result.filter(p => p.address.includes(selectedCity));
    }

    // 免费
    if (filterFree) {
      result = result.filter(p => p.price === '免费');
    }

    // 高分
    if (filterRating) {
      result = result.filter(p => (p.rating ?? 0) >= 4.5);
    }

    return result;
  }

  function refreshAll(options: { fitIsochrone?: boolean } = {}): void {
    const filtered = applyFilters(POIS);
    const reachable = filtered.filter(p => getTimeForMode(p, currentMode) <= currentMaxTime);

    // 更新地图
    mapController.drawIsochrones(currentMaxTime, { fit: options.fitIsochrone ?? false });
    mapController.updatePois(filtered, currentMode, currentMaxTime);

    // 更新统计
    const statTotal = document.getElementById('stat-total');
    const statReachable = document.getElementById('stat-reachable');
    const statPercent = document.getElementById('stat-percent');
    if (statTotal) statTotal.textContent = String(filtered.length);
    if (statReachable) statReachable.textContent = String(reachable.length);
    if (statPercent) statPercent.textContent = filtered.length > 0 ? `${Math.round(reachable.length / filtered.length * 100)}%` : '0%';

    // 更新列表
    renderPoiList(filtered);
  }

  function renderPoiList(pois: POI[]): void {
    const listEl = document.getElementById('poi-list');
    const sortCount = document.getElementById('sort-count');
    if (!listEl) return;

    const sorted = [...pois].sort((a, b) => {
      const ta = getTimeForMode(a, currentMode);
      const tb = getTimeForMode(b, currentMode);
      return ta - tb;
    });

    const inRange = sorted.filter(p => getTimeForMode(p, currentMode) <= currentMaxTime);
    const outOfRange = sorted.filter(p => getTimeForMode(p, currentMode) > currentMaxTime);

    if (sortCount) sortCount.textContent = `共${inRange.length}处可达`;

    const renderCard = (poi: POI, dim = false): string => {
      const time = getTimeForMode(poi, currentMode);
      const cat = CATEGORIES.find(c => c.key === poi.category);
      const isSelected = selectedPoiId === poi.id;
      const timeText = time >= 900 ? '超远' : `${time}分钟`;

      return `
        <div class="poi-card ${dim ? 'dim' : ''} ${isSelected ? 'selected' : ''}" data-id="${poi.id}">
          <div class="poi-card-header">
            <div class="poi-card-cat" style="color:${cat?.color || '#666'}">${cat?.icon || ''} ${poi.category}</div>
            <div class="poi-card-actions">
              <div class="poi-card-time ${dim ? 'out' : ''}">${timeText}</div>
              <a class="poi-card-maplink" href="${getMapUrl(poi)}" target="_blank" rel="noopener noreferrer" title="在高德地图查看" data-noclick="1">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
              </a>
            </div>
          </div>
          <div class="poi-card-name">${poi.name}</div>
          <div class="poi-card-desc">${poi.description.slice(0, 70)}${poi.description.length > 70 ? '...' : ''}</div>
          <div class="poi-card-footer">
            <div class="poi-card-tags">
              ${poi.tags.slice(0, 3).map(t => `<span class="poi-tag">${t}</span>`).join('')}
            </div>
            ${poi.price ? `<span class="poi-card-price">${poi.price}</span>` : ''}
          </div>
          ${!dim ? `<div class="poi-card-bar" style="--bar-width:${Math.min(time / currentMaxTime * 100, 100)}%;--bar-color:${cat?.color || '#ccc'}"></div>` : ''}
        </div>
      `;
    };

    let html = '';
    if (inRange.length > 0) {
      html += `<div class="poi-section-title">🎯 ${currentMaxTime}分钟内可达（${inRange.length}个）</div>`;
      html += inRange.map(p => renderCard(p)).join('');
    }
    if (outOfRange.length > 0) {
      html += `<div class="poi-section-title dim-title">⏳ 超出当前范围</div>`;
      html += outOfRange.slice(0, 8).map(p => renderCard(p, true)).join('');
      if (outOfRange.length > 8) {
        html += `<div class="poi-more">还有 ${outOfRange.length - 8} 个地点，调整时间可查看</div>`;
      }
    }
    if (pois.length === 0) {
      html += `<div class="poi-empty">没有匹配的地点，试试调整筛选条件</div>`;
    }

    listEl.innerHTML = html;

    // 绑定卡片点击
    listEl.querySelectorAll('.poi-card').forEach(card => {
      card.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('.poi-card-maplink')) return;
        const id = card.getAttribute('data-id');
        const poi = POIS.find(p => p.id === id);
        if (!poi) return;
        selectedPoiId = poi.id;
        showDetail(poi);
        mapController.flyToPoi(poi);
        highlightPoiCard(poi.id);
      });
    });
  }

  function highlightPoiCard(id: string): void {
    document.querySelectorAll('.poi-card').forEach(c => c.classList.toggle('selected', c.getAttribute('data-id') === id));
    const card = document.querySelector(`.poi-card[data-id="${id}"]`);
    card?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function showDetail(poi: POI): void {
    const overlay = document.getElementById('poi-detail-overlay');
    if (!overlay) return;

    const time = getTimeForMode(poi, currentMode);
    const cat = CATEGORIES.find(c => c.key === poi.category);
    const inRange = time <= currentMaxTime;

    overlay.innerHTML = `
      <div class="poi-detail">
        <button class="detail-close" id="detail-close" title="关闭 (Esc)">✕</button>
        <div class="detail-header" style="background: linear-gradient(135deg, ${cat?.color || '#666'}18, ${cat?.color || '#666'}06)">
          <div class="detail-cat" style="color:${cat?.color || '#666'}">${cat?.icon || ''} ${poi.category}</div>
          <h2 class="detail-name">${poi.name}</h2>
          <div class="detail-time-row">
            <span class="detail-time-badge ${inRange ? 'in' : 'out'}">
              🚗 约 ${time >= 900 ? '超远' : time + '分钟'}
            </span>
            ${poi.rating ? `<span class="detail-rating">⭐ ${poi.rating}</span>` : ''}
            ${poi.price ? `<span class="detail-price">💰 ${poi.price}</span>` : ''}
          </div>
        </div>
        <div class="detail-body">
          <div class="detail-section">
            <div class="detail-label">简介</div>
            <div class="detail-text">${poi.description}</div>
          </div>
          ${poi.address ? `
            <div class="detail-section">
              <div class="detail-label">地址</div>
              <div class="detail-text">📍 ${poi.address}</div>
            </div>
          ` : ''}
          ${poi.hours ? `
            <div class="detail-section">
              <div class="detail-label">开放时间</div>
              <div class="detail-text">🕐 ${poi.hours}</div>
            </div>
          ` : ''}
          <div class="detail-section">
            <div class="detail-label">标签</div>
            <div class="detail-tags">
              ${poi.tags.map(t => `<span class="detail-tag">${t}</span>`).join('')}
            </div>
          </div>
          <a class="detail-map-btn" href="${getMapUrl(poi)}" target="_blank" rel="noopener noreferrer">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
            在高德地图查看
          </a>
        </div>
      </div>
    `;
    overlay.classList.add('open');
    detailOpen = true;

    document.getElementById('detail-close')?.addEventListener('click', closeDetail);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeDetail();
    });
  }

  function closeDetail(): void {
    const overlay = document.getElementById('poi-detail-overlay');
    overlay?.classList.remove('open');
    selectedPoiId = null;
    detailOpen = false;
    document.querySelectorAll('.poi-card').forEach(c => c.classList.remove('selected'));
  }
}

function getMapUrl(poi: POI): string {
  if (poi.mapUrl) return poi.mapUrl;
  const city = poi.address.includes('青岛') ? '青岛'
    : poi.address.includes('烟台') ? '烟台'
    : poi.address.includes('威海') ? '威海'
    : poi.address.includes('潍坊') ? '潍坊'
    : poi.address.includes('临沂') ? '临沂'
    : poi.address.includes('日照') ? '日照'
    : poi.address.includes('枣庄') ? '枣庄'
    : poi.address.includes('东营') ? '东营'
    : poi.address.includes('菏泽') ? '菏泽'
    : poi.address.includes('济南') ? '济南'
    : poi.address.includes('泰安') ? '泰安'
    : poi.address.includes('淄博') ? '淄博'
    : poi.address.includes('聊城') ? '聊城'
    : poi.address.includes('德州') ? '德州'
    : poi.address.includes('滨州') ? '滨州'
    : poi.address.includes('济宁') ? '济宁'
    : '济南';
  return `https://ditu.amap.com/search?query=${encodeURIComponent(city + ' ' + poi.name)}`;
}
