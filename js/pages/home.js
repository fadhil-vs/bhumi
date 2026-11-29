/**
 * Bhumi Foods — Homepage Page Script
 * Orchestrates all sections on index.html:
 * - 50/50 Split Hero with instant product showcase
 * - 9-Product Featured Grid
 * - Video process cards & Categories
 */

import { renderNavbar, initNavbar }   from '../components/navbar.js';
import { renderFooter, initFooter }   from '../components/footer.js';
import { renderProductCard, renderProductCardSkeleton, initQuickAddButtons } from '../components/productCard.js';
import { renderVideoCard, initYouTubeEmbeds } from '../components/videoPlayer.js';
import { getFeaturedProducts, getProducts } from '../services/products.js';
import { getCategories, PLACEHOLDER_CATEGORIES } from '../services/categories.js';
import { getFactoryVideos, getPhysicalStores, getIframeVideos, normalizeEmbedUrl } from '../services/content.js';
import { getLang, t, applyLangFont }  from '../utils/i18n.js';
import { initScrollSpy }              from '../utils/dom.js';

async function init() {
  const lang = getLang();
  applyLangFont();

  // ── Shared layout components ──────────────────────────────
  document.getElementById('nav-container').innerHTML  = renderNavbar();
  document.getElementById('footer-container').innerHTML = renderFooter();
  initNavbar();
  initFooter();
  initScrollSpy();
  initQuickAddButtons();

  // ── Run sections in parallel ──────────────────────────────
  await Promise.all([
    loadHeroShowcase(lang),
    loadFeaturedProducts(lang),
    loadProcessVideos(lang),
    loadIframeVideos(lang),
    loadPhysicalStores(lang),
    loadCategories(lang),
  ]);

  // ── Page ready ───────────────────────────────────────────
  document.body.classList.add('page-enter');
}

/* ── Hero Showcase (Top Products beside Headline) ───────── */
async function loadHeroShowcase(lang) {
  const container = document.getElementById('hero-products-showcase');
  if (!container) return;

  try {
    const featured = await getFeaturedProducts();
    const showcaseItems = featured.slice(0, 4); // Show up to 4 top products right at the top

    if (showcaseItems.length) {
      container.innerHTML = showcaseItems.map(p => renderProductCard(p, lang)).join('');
    } else {
      const all = await getProducts({ perPage: 4 });
      if (all?.data?.length) {
        container.innerHTML = all.data.map(p => renderProductCard(p, lang)).join('');
      }
    }
  } catch (err) {
    console.warn('[Hero] Showcase load failed:', err.message);
  }
}

/* ── Featured Products (Up to 9 products in 3x3 Grid) ───── */
async function loadFeaturedProducts(lang) {
  const grid = document.getElementById('featured-grid');
  if (!grid) return;

  // Show 9 skeletons while loading
  grid.innerHTML = Array(9).fill(renderProductCardSkeleton()).join('');

  try {
    const products = await getFeaturedProducts();
    if (products.length) {
      grid.innerHTML = products.map(p => renderProductCard(p, lang)).join('');
    } else {
      const all = await getProducts({ perPage: 9 });
      if (all?.data?.length) {
        grid.innerHTML = all.data.map(p => renderProductCard(p, lang)).join('');
      }
    }
  } catch {
    // Skeletons replaced with placeholder data from service
  }
}

/* ── Factory Videos (MP4 / YouTube from Supabase) ───────── */
async function loadProcessVideos(lang) {
  const container = document.getElementById('process-videos');
  if (!container) return;

  const steps = await getFactoryVideos(lang);
  container.innerHTML = steps.map(s => renderVideoCard(s, lang)).join('');
  // Also wire up after MutationObserver mirrors to desktop
  setTimeout(() => initYouTubeEmbeds(), 60);
}

/* ── Iframe Video Highlights ────────────────────────────── */
async function loadIframeVideos(lang) {
  const section = document.getElementById('video-showcase');
  const grid = document.getElementById('video-showcase-grid');
  if (!section || !grid) return;

  const items = await getIframeVideos();
  if (!items.length) {
    section.classList.add('hidden');
    return;
  }

  section.classList.remove('hidden');
  grid.innerHTML = items.map(item => {
    const title = item[`title_${lang}`] || item.title_en || 'Bhumi Foods Video';
    const src = normalizeEmbedUrl(item.embed_url);
    return /* html */`
      <div class="bg-white rounded-xl overflow-hidden border border-[#D6E4F2] shadow-sm flex flex-col">
        <div class="aspect-video bg-[#1B4170]/10 relative">
          <iframe
            src="${src}"
            title="${title}"
            class="w-full h-full"
            frameborder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowfullscreen
            loading="lazy"
          ></iframe>
        </div>
        <div class="p-4">
          <h3 class="font-heading text-base font-bold text-[#27598A]">${title}</h3>
          ${item.description_en ? `<p class="text-xs text-[#6B7280] mt-1 leading-relaxed">${item.description_en}</p>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

/* ── Physical Stores (2 Outlets from Supabase) ──────────── */
async function loadPhysicalStores(lang) {
  const grid = document.getElementById('stores-grid');
  if (!grid) return;

  const stores = await getPhysicalStores();
  grid.innerHTML = stores.map(store => {
    const name = store[`name_${lang}`] || store.name_en;
    const photo = store.photo_url || '/assets/images/fact_product.webp';
    const telHref = `tel:${(store.phone || '').replace(/\s+/g, '')}`;
    const mapsHref = store.maps_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(store.address || name)}`;

    return /* html */`
      <div class="bg-[#EEF4FA]/60 rounded-2xl p-5 sm:p-6 border border-[#D6E4F2] shadow-sm flex flex-col sm:flex-row gap-5 items-stretch">
        <!-- Store Photo -->
        <div class="sm:w-44 md:w-48 shrink-0 rounded-xl overflow-hidden bg-white border border-[#D6E4F2] relative h-48 sm:h-auto">
          <img src="${photo}" alt="${name}" class="w-full h-full object-cover" loading="lazy">
          <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1B4170]/90 via-[#1B4170]/35 to-transparent p-2.5">
            <span class="text-[10px] font-bold text-white uppercase tracking-wider">Store ${store.store_order}</span>
          </div>
        </div>

        <!-- Store Details -->
        <div class="flex-1 flex flex-col justify-between space-y-3">
          <div class="space-y-2.5">
            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#D6E4F2] text-[#27598A] text-xs font-semibold">
              <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              ${store.badge_en || 'Open Monday – Saturday'}
            </div>

            <h3 class="font-heading text-lg sm:text-xl font-bold text-[#27598A] leading-snug">
              ${name}
            </h3>

            <ul class="space-y-2 text-xs sm:text-sm text-gray-700">
              <li class="flex items-start gap-2.5">
                <svg class="w-4 h-4 text-[#27598A] shrink-0 mt-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                  <path stroke-linecap="round" stroke-linejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
                </svg>
                <span>${store.address}</span>
              </li>
              ${store.hours ? `
                <li class="flex items-center gap-2.5">
                  <svg class="w-4 h-4 text-[#27598A] shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>
                  </svg>
                  <span>${store.hours}</span>
                </li>` : ''}
              <li class="flex items-center gap-2.5">
                <svg class="w-4 h-4 text-[#27598A] shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/>
                </svg>
                <a href="${telHref}" class="font-semibold text-[#27598A] hover:underline">${store.phone}</a>
              </li>
            </ul>
          </div>

          <div class="flex flex-wrap items-center gap-2.5 pt-1">
            <a href="${mapsHref}" target="_blank" rel="noopener noreferrer"
              class="px-4 py-2 rounded-[4px] bg-[#27598A] hover:bg-[#1B4170] text-white font-semibold text-xs sm:text-sm transition inline-flex items-center gap-1.5 shadow-sm">
              <svg class="w-3.5 h-3.5 text-[#FCD34D]" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clip-rule="evenodd"/>
              </svg>
              <span>Get Directions</span>
            </a>
            <a href="${telHref}"
              class="px-4 py-2 rounded-[4px] bg-white border border-[#27598A]/30 hover:border-[#27598A] text-[#27598A] font-semibold text-xs sm:text-sm transition">
              Call Store
            </a>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

/* ── Category Grid ───────────────────────────────────────── */
async function loadCategories(lang) {
  const grid = document.getElementById('category-grid');
  if (!grid) return;

  try {
    const categories = await getCategories();
    grid.innerHTML = categories.map(cat => renderCategoryCard(cat, lang)).join('');
  } catch {
    grid.innerHTML = PLACEHOLDER_CATEGORIES.map(cat => renderCategoryCard(cat, lang)).join('');
  }
}

function renderCategoryCard(cat, lang) {
  const name    = cat[`name_${lang}`] || cat.name_en;
  const imgPath = cat.image_path
    ? resolveImageUrl(cat.image_path)
    : `/assets/images/category-placeholder.svg`;

  const bgMap = {
    'chilli-powders':    '#7B2D1E',
    'turmeric-powders':  '#C07722',
    'coriander-powders': '#3A6B35',
    'garam-masala':      '#5C3317',
    'meat-masala':       '#6B2D2D',
    'special-blends':    '#214A36',
  };
  const bg = bgMap[cat.slug] || '#214A36';

  return /* html */`
    <a href="/products.html?category=${cat.slug}"
      class="category-card group block overflow-hidden rounded-sm relative aspect-[4/5] bg-sage-light hover:shadow-lg transition-all duration-300">
      <div class="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105"
        style="background-color: ${bg};">
        <img
          src="${imgPath}"
          alt="${name}"
          loading="lazy"
          class="w-full h-full object-cover opacity-85 group-hover:opacity-95 transition-opacity"
          onerror="this.style.display='none'">
      </div>
      <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
      <div class="absolute bottom-0 left-0 right-0 p-5">
        <h3 class="font-heading text-lg font-medium text-white mb-1 group-hover:text-beige transition-colors">
          ${name}
        </h3>
        <span class="text-xs text-white/70 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
          View range <span aria-hidden="true">→</span>
        </span>
      </div>
    </a>
  `;
}

document.addEventListener('DOMContentLoaded', init);
