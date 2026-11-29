/**
 * Bhumi Foods — Factory MP4 & Iframe Videos Admin JS
 */
import { requireAuth, initLogout } from './auth.js';
import { supabase } from '../config/supabase.js';
import { normalizeEmbedUrl } from '../services/content.js';

async function init() {
  await requireAuth();
  initLogout();
  await Promise.all([loadVideoSlots(), loadIframeVideos()]);
  initAddIframe();
}

function getYouTubeId(url) {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function isMp4Url(url) {
  if (!url) return false;
  if (getYouTubeId(url)) return false;
  return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url) || url.includes('/storage/v1/object/');
}

async function uploadMp4ToSupabase(file, stepNumber) {
  const ext = (file.name.split('.').pop() || 'mp4').toLowerCase();
  const path = `factory/step-${stepNumber}-${Date.now()}.${ext}`;

  // Try 'videos' bucket first, fall back to 'product-images' if bucket doesn't exist
  for (const bucket of ['videos', 'product-images']) {
    const { error } = await supabase.storage.from(bucket).upload(path, file, {
      contentType: file.type || 'video/mp4',
      upsert: true,
    });
    if (!error) {
      const { data } = supabase.storage.from(bucket).getPublicUrl(path);
      return { url: data.publicUrl, error: null };
    }
    console.warn(`[Videos Admin] Upload to bucket '${bucket}' failed:`, error.message);
  }
  return { url: null, error: 'Upload failed. Ensure the "videos" Storage bucket exists in Supabase (run updated schema.sql).' };
}

/* ── PART 1: FACTORY PROCESS MP4 SLOTS ──────────────────── */
async function loadVideoSlots() {
  const container = document.getElementById('video-slots');
  if (!container) return;
  container.innerHTML = '';

  const { data, error } = await supabase
    .from('factory_videos')
    .select('*')
    .order('process_step');

  if (error) {
    container.innerHTML = `<p class="text-red-500 text-sm">Error loading factory_videos: ${error.message}</p>`;
    return;
  }

  (data || []).forEach(video => {
    const url = video.storage_path || '';
    const ytId = getYouTubeId(url);
    const mp4 = isMp4Url(url);

    const card = document.createElement('div');
    card.className = 'admin-card video-slot';
    card.dataset.id = video.id;
    card.innerHTML = `
      <div class="flex items-center justify-between mb-5">
        <div class="flex items-center gap-3">
          <div class="w-8 h-8 rounded-full bg-forest/10 flex items-center justify-center">
            <span class="text-forest font-bold text-sm">${video.process_step}</span>
          </div>
          <div>
            <h3 class="font-heading text-base text-forest font-semibold">${video.title_en || `Step ${video.process_step}`}</h3>
            <p class="text-xs text-gray-500">${video.sub_en || ''}</p>
          </div>
        </div>
        <label class="relative inline-flex items-center cursor-pointer" title="Active">
          <input type="checkbox" name="is_active" class="sr-only peer" ${video.is_active ? 'checked' : ''}>
          <div class="w-9 h-5 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-forest"></div>
        </label>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <!-- MP4 Upload + Direct URL -->
        <div class="space-y-3">
          <label class="admin-label">Upload MP4 Video</label>
          <div class="video-drop-zone border-2 border-dashed border-sage rounded-sm p-4 text-center cursor-pointer hover:border-forest/50 transition-colors" role="button">
            <div class="mp4-preview ${mp4 ? '' : 'hidden'} mb-2">
              <video class="h-32 mx-auto rounded-sm bg-black" src="${mp4 ? url : ''}" controls muted playsinline></video>
            </div>
            <div class="yt-preview ${ytId ? '' : 'hidden'} mb-2">
              ${ytId ? `<img src="https://img.youtube.com/vi/${ytId}/hqdefault.jpg" alt="YouTube thumbnail" class="h-28 mx-auto rounded-sm object-cover">` : ''}
            </div>
            <p class="text-xs text-gray-600">Drop <strong>.mp4</strong> here or <span class="text-forest font-semibold underline">browse file</span> (max 50MB)</p>
            <p class="upload-status text-[11px] text-gray-400 mt-1"></p>
            <input type="file" accept="video/mp4,video/webm,video/quicktime" class="video-file-input hidden">
          </div>

          <div>
            <label class="admin-label">Or Paste MP4 / YouTube URL</label>
            <input type="url" name="video_url" class="admin-input text-sm"
              placeholder="https://...video.mp4 or YouTube URL"
              value="${url}">
          </div>
        </div>

        <!-- Titles & Save -->
        <div class="space-y-3">
          <div>
            <label class="admin-label">Step Title (English)</label>
            <input type="text" name="title_en" class="admin-input text-sm" value="${video.title_en || ''}">
          </div>
          <div>
            <label class="admin-label">Step Title (Malayalam)</label>
            <input type="text" name="title_ml" class="admin-input text-sm font-ml" lang="ml" value="${video.title_ml || ''}">
          </div>
          <div>
            <label class="admin-label">Short Subtitle (English)</label>
            <input type="text" name="sub_en" class="admin-input text-sm" value="${video.sub_en || ''}">
          </div>
          <button type="button" class="save-video-btn btn-forest rounded-sm text-xs py-2.5 px-4 w-full justify-center">
            Save This Step
          </button>
          <p class="save-status text-xs text-center text-gray-500 hidden"></p>
        </div>
      </div>
    `;

    const dropZone = card.querySelector('.video-drop-zone');
    const fileInput = card.querySelector('.video-file-input');
    const urlInput = card.querySelector('[name="video_url"]');
    const mp4Prev = card.querySelector('.mp4-preview');
    const ytPrev = card.querySelector('.yt-preview');
    const uploadStatus = card.querySelector('.upload-status');

    function refreshPreview(nextUrl) {
      const nextYt = getYouTubeId(nextUrl);
      const nextMp4 = isMp4Url(nextUrl);
      if (nextMp4) {
        mp4Prev.querySelector('video').src = nextUrl;
        mp4Prev.classList.remove('hidden');
        ytPrev.classList.add('hidden');
      } else if (nextYt) {
        ytPrev.innerHTML = `<img src="https://img.youtube.com/vi/${nextYt}/hqdefault.jpg" alt="Thumbnail" class="h-28 mx-auto rounded-sm object-cover">`;
        ytPrev.classList.remove('hidden');
        mp4Prev.classList.add('hidden');
      } else {
        mp4Prev.classList.add('hidden');
        ytPrev.classList.add('hidden');
      }
    }

    dropZone.addEventListener('click', () => fileInput.click());
    dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('border-forest'); });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('border-forest'));
    dropZone.addEventListener('drop', async e => {
      e.preventDefault();
      dropZone.classList.remove('border-forest');
      const file = e.dataTransfer.files[0];
      if (file) await handleFile(file);
    });
    fileInput.addEventListener('change', async () => {
      if (fileInput.files[0]) await handleFile(fileInput.files[0]);
      fileInput.value = '';
    });

    async function handleFile(file) {
      uploadStatus.textContent = `Uploading ${file.name}…`;
      uploadStatus.className = 'upload-status text-[11px] text-forest mt-1';
      const { url: uploadedUrl, error: upErr } = await uploadMp4ToSupabase(file, video.process_step);
      if (uploadedUrl) {
        urlInput.value = uploadedUrl;
        refreshPreview(uploadedUrl);
        uploadStatus.textContent = '✓ MP4 uploaded! Click "Save This Step" to publish.';
        uploadStatus.className = 'upload-status text-[11px] text-green-700 mt-1';
      } else {
        uploadStatus.textContent = upErr;
        uploadStatus.className = 'upload-status text-[11px] text-red-600 mt-1';
      }
    }

    urlInput.addEventListener('input', e => refreshPreview(e.target.value.trim()));

    card.querySelector('.save-video-btn').addEventListener('click', async () => {
      const btn = card.querySelector('.save-video-btn');
      const statusEl = card.querySelector('.save-status');
      const finalUrl = urlInput.value.trim();
      const yt = getYouTubeId(finalUrl);

      btn.textContent = 'Saving…';
      btn.disabled = true;

      const payload = {
        title_en:       card.querySelector('[name="title_en"]').value.trim(),
        title_ml:       card.querySelector('[name="title_ml"]').value.trim() || null,
        sub_en:         card.querySelector('[name="sub_en"]').value.trim() || null,
        is_active:      card.querySelector('[name="is_active"]').checked,
        storage_path:   finalUrl || null,
        thumbnail_path: yt ? `https://img.youtube.com/vi/${yt}/hqdefault.jpg` : null,
      };

      const { error: saveErr } = await supabase
        .from('factory_videos')
        .update(payload)
        .eq('id', video.id);

      btn.disabled = false;
      if (saveErr) {
        btn.textContent = 'Error!';
        statusEl.textContent = saveErr.message;
        statusEl.classList.remove('hidden');
      } else {
        btn.textContent = 'Saved ✓';
        statusEl.textContent = 'Changes saved successfully.';
        statusEl.classList.remove('hidden');
        setTimeout(() => {
          btn.textContent = 'Save This Step';
          statusEl.classList.add('hidden');
        }, 2500);
      }
    });

    container.appendChild(card);
  });
}

/* ── PART 2: IFRAME VIDEOS MANAGER ──────────────────────── */
async function loadIframeVideos() {
  const list = document.getElementById('iframe-videos-list');
  if (!list) return;

  const { data, error } = await supabase
    .from('iframe_videos')
    .select('*')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    list.innerHTML = `<p class="text-sm text-amber-700 bg-amber-50 border border-amber-200 p-4 rounded-sm col-span-full">Iframe videos table not ready yet. Run the updated <code>supabase/schema.sql</code> in Supabase SQL Editor. (${error.message})</p>`;
    return;
  }

  if (!data || data.length === 0) {
    list.innerHTML = `<p class="text-sm text-gray-400 py-6 text-center col-span-full">No iframe videos added yet. Use the form above to add one.</p>`;
    return;
  }

  list.innerHTML = '';
  data.forEach(item => {
    const embedSrc = normalizeEmbedUrl(item.embed_url);
    const card = document.createElement('div');
    card.className = 'admin-card space-y-3';
    card.innerHTML = `
      <div class="flex items-start justify-between gap-3">
        <div>
          <h4 class="font-semibold text-sm text-forest">${item.title_en}</h4>
          ${item.description_en ? `<p class="text-xs text-gray-500 mt-0.5">${item.description_en}</p>` : ''}
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <label class="relative inline-flex items-center cursor-pointer" title="Active">
            <input type="checkbox" class="sr-only peer iframe-active-toggle" ${item.is_active ? 'checked' : ''}>
            <div class="w-9 h-5 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-forest"></div>
          </label>
          <button type="button" class="delete-iframe-btn text-xs text-red-600 hover:underline px-2 py-1">Delete</button>
        </div>
      </div>
      <div class="aspect-video rounded-sm overflow-hidden border border-sage bg-black/5">
        <iframe src="${embedSrc}" class="w-full h-full" frameborder="0" allowfullscreen loading="lazy"></iframe>
      </div>
      <p class="text-[11px] text-gray-400 truncate">Embed: ${embedSrc}</p>
    `;

    card.querySelector('.iframe-active-toggle').addEventListener('change', async e => {
      await supabase.from('iframe_videos').update({ is_active: e.target.checked }).eq('id', item.id);
    });

    card.querySelector('.delete-iframe-btn').addEventListener('click', async () => {
      if (!confirm(`Delete iframe video "${item.title_en}"?`)) return;
      await supabase.from('iframe_videos').delete().eq('id', item.id);
      await loadIframeVideos();
    });

    list.appendChild(card);
  });
}

function initAddIframe() {
  document.getElementById('add-iframe-btn')?.addEventListener('click', async () => {
    const titleEn = document.getElementById('iframe-title-en').value.trim();
    const titleMl = document.getElementById('iframe-title-ml').value.trim();
    const rawUrl = document.getElementById('iframe-embed-url').value.trim();
    const descEn = document.getElementById('iframe-desc-en').value.trim();
    const order = parseInt(document.getElementById('iframe-order').value || '1', 10);
    const statusEl = document.getElementById('iframe-add-status');

    if (!titleEn || !rawUrl) {
      statusEl.textContent = 'Please enter both Title and Video URL / <iframe>.';
      statusEl.className = 'text-xs text-red-600';
      return;
    }

    const embedUrl = normalizeEmbedUrl(rawUrl);
    statusEl.textContent = 'Saving…';
    statusEl.className = 'text-xs text-gray-500';

    const { error } = await supabase.from('iframe_videos').insert({
      title_en: titleEn,
      title_ml: titleMl || null,
      description_en: descEn || null,
      embed_url: embedUrl,
      display_order: Number.isNaN(order) ? 1 : order,
      is_active: true,
    });

    if (error) {
      statusEl.textContent = `Error: ${error.message}`;
      statusEl.className = 'text-xs text-red-600';
      return;
    }

    document.getElementById('iframe-title-en').value = '';
    document.getElementById('iframe-title-ml').value = '';
    document.getElementById('iframe-embed-url').value = '';
    document.getElementById('iframe-desc-en').value = '';
    statusEl.textContent = '✓ Iframe video added!';
    statusEl.className = 'text-xs text-green-700';
    await loadIframeVideos();
    setTimeout(() => { statusEl.textContent = ''; }, 2500);
  });
}

init();
