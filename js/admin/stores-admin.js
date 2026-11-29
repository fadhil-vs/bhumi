/**
 * Bhumi Foods — Physical Stores Admin JS (2 Stores)
 */
import { requireAuth, initLogout } from './auth.js';
import { supabase } from '../config/supabase.js';
import { DEFAULT_STORES } from '../services/content.js';

async function init() {
  await requireAuth();
  initLogout();
  await loadStores();
}

async function uploadStorePhoto(file, storeId) {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const path = `stores/store-${storeId}-${Date.now()}.${ext}`;

  for (const bucket of ['stores', 'product-images']) {
    const { error } = await supabase.storage.from(bucket).upload(path, file, {
      contentType: file.type || 'image/jpeg',
      upsert: true,
    });
    if (!error) {
      const { data } = supabase.storage.from(bucket).getPublicUrl(path);
      return { url: data.publicUrl, error: null };
    }
  }
  return { url: null, error: 'Upload failed. Ensure the "stores" or "product-images" bucket exists in Supabase.' };
}

async function loadStores() {
  const container = document.getElementById('stores-container');
  if (!container) return;

  const { data, error } = await supabase
    .from('physical_stores')
    .select('*')
    .order('store_order', { ascending: true });

  if (error) {
    container.innerHTML = `<div class="admin-card col-span-full bg-amber-50 border-amber-200 text-amber-800 text-sm">
      <strong>Setup required:</strong> Run the updated <code>supabase/schema.sql</code> in Supabase SQL Editor to create the <code>physical_stores</code> table. (${error.message})
    </div>`;
    return;
  }

  const stores = (data && data.length) ? data : DEFAULT_STORES;
  container.innerHTML = '';

  stores.forEach(store => {
    const card = document.createElement('div');
    card.className = 'admin-card space-y-4';
    card.innerHTML = `
      <div class="flex items-center justify-between border-b border-sage pb-3">
        <div class="flex items-center gap-2.5">
          <span class="w-7 h-7 rounded-full bg-forest text-white text-xs font-bold flex items-center justify-center">${store.store_order}</span>
          <h2 class="font-heading text-base font-semibold text-forest">Store ${store.store_order}</h2>
        </div>
        <label class="relative inline-flex items-center cursor-pointer" title="Show on Homepage">
          <input type="checkbox" name="is_active" class="sr-only peer" ${store.is_active ? 'checked' : ''}>
          <div class="w-9 h-5 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-forest"></div>
        </label>
      </div>

      <!-- Photo Upload + Preview -->
      <div>
        <label class="admin-label">Store Photo</label>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <div class="h-36 rounded-sm overflow-hidden border border-sage bg-gray-50">
            <img src="${store.photo_url || '/assets/images/fact_product.webp'}" alt="Store ${store.store_order}" class="store-photo-preview w-full h-full object-cover">
          </div>
          <div class="space-y-2">
            <div class="photo-drop-zone border-2 border-dashed border-sage rounded-sm p-3 text-center cursor-pointer hover:border-forest/50 transition-colors" role="button">
              <p class="text-xs text-gray-600">Drop image or <span class="text-forest font-semibold underline">upload photo</span></p>
              <p class="upload-status text-[11px] text-gray-400 mt-1"></p>
              <input type="file" accept="image/*" class="photo-file-input hidden">
            </div>
            <input type="text" name="photo_url" class="admin-input text-xs" placeholder="Or paste image URL" value="${store.photo_url || ''}">
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="admin-label">Store Name (English)</label>
          <input type="text" name="name_en" class="admin-input text-sm" value="${store.name_en || ''}">
        </div>
        <div>
          <label class="admin-label">Store Name (Malayalam)</label>
          <input type="text" name="name_ml" class="admin-input text-sm font-ml" lang="ml" value="${store.name_ml || ''}">
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="admin-label">Phone Number</label>
          <input type="tel" name="phone" class="admin-input text-sm" value="${store.phone || ''}" placeholder="+91 9744 033 555">
        </div>
        <div>
          <label class="admin-label">Status Badge</label>
          <input type="text" name="badge_en" class="admin-input text-sm" value="${store.badge_en || ''}" placeholder="Open Monday – Saturday">
        </div>
      </div>

      <div>
        <label class="admin-label">Location / Full Address</label>
        <textarea name="address" rows="2" class="admin-input text-sm">${store.address || ''}</textarea>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="admin-label">Opening Hours</label>
          <input type="text" name="hours" class="admin-input text-sm" value="${store.hours || ''}">
        </div>
        <div>
          <label class="admin-label">Google Maps Link</label>
          <input type="url" name="maps_url" class="admin-input text-sm" value="${store.maps_url || ''}">
        </div>
      </div>

      <div class="pt-2 flex items-center gap-3">
        <button type="button" class="save-store-btn btn-forest rounded-sm text-xs py-2.5 px-5">Save Store ${store.store_order}</button>
        <span class="save-status text-xs text-gray-500"></span>
      </div>
    `;

    const dropZone = card.querySelector('.photo-drop-zone');
    const fileInput = card.querySelector('.photo-file-input');
    const photoUrlInput = card.querySelector('[name="photo_url"]');
    const photoPreview = card.querySelector('.store-photo-preview');
    const uploadStatus = card.querySelector('.upload-status');

    dropZone.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files[0];
      if (!file) return;
      uploadStatus.textContent = 'Uploading…';
      const { url, error: upErr } = await uploadStorePhoto(file, store.id);
      if (url) {
        photoUrlInput.value = url;
        photoPreview.src = url;
        uploadStatus.textContent = '✓ Uploaded!';
        uploadStatus.className = 'upload-status text-[11px] text-green-700 mt-1';
      } else {
        uploadStatus.textContent = upErr;
        uploadStatus.className = 'upload-status text-[11px] text-red-600 mt-1';
      }
      fileInput.value = '';
    });

    photoUrlInput.addEventListener('input', e => {
      if (e.target.value.trim()) photoPreview.src = e.target.value.trim();
    });

    card.querySelector('.save-store-btn').addEventListener('click', async () => {
      const btn = card.querySelector('.save-store-btn');
      const statusEl = card.querySelector('.save-status');
      btn.textContent = 'Saving…';
      btn.disabled = true;

      const payload = {
        id:          store.id,
        store_order: store.store_order,
        name_en:     card.querySelector('[name="name_en"]').value.trim(),
        name_ml:     card.querySelector('[name="name_ml"]').value.trim() || null,
        badge_en:    card.querySelector('[name="badge_en"]').value.trim() || 'Open Monday – Saturday',
        address:     card.querySelector('[name="address"]').value.trim(),
        phone:       card.querySelector('[name="phone"]').value.trim(),
        hours:       card.querySelector('[name="hours"]').value.trim(),
        maps_url:    card.querySelector('[name="maps_url"]').value.trim() || null,
        photo_url:   photoUrlInput.value.trim() || null,
        is_active:   card.querySelector('[name="is_active"]').checked,
        updated_at:  new Date().toISOString(),
      };

      const { error: saveErr } = await supabase
        .from('physical_stores')
        .upsert(payload, { onConflict: 'id' });

      btn.disabled = false;
      btn.textContent = `Save Store ${store.store_order}`;
      if (saveErr) {
        statusEl.textContent = `Error: ${saveErr.message}`;
        statusEl.className = 'save-status text-xs text-red-600';
      } else {
        statusEl.textContent = '✓ Store saved!';
        statusEl.className = 'save-status text-xs text-green-700';
        setTimeout(() => { statusEl.textContent = ''; }, 2500);
      }
    });

    container.appendChild(card);
  });
}

init();
