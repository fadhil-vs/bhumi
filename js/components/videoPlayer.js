/**
 * Bhumi Foods — Process Video Player Component
 * Supports uploaded MP4 videos (auto-looping muted preview + click for controls/sound),
 * YouTube URLs, and styled placeholders.
 */

/** Extract YouTube video ID from any YT URL */
function getYouTubeId(url) {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

/** Check if URL is a direct video file (MP4/WebM/MOV or Supabase Storage video) */
function isDirectVideoUrl(url) {
  if (!url) return false;
  if (getYouTubeId(url)) return false;
  return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url) || url.includes('/storage/v1/object/');
}

/**
 * Render a single process step card.
 * @param {Object} step  - { step_number, title_en, title_ml, sub_en, sub_ml, storage_path, thumbnail_path }
 * @param {string} lang
 */
export function renderVideoCard(step, lang = 'en') {
  const title  = step[`title_${lang}`] || step.title_en || `Step ${step.step_number}`;
  const sub    = step[`sub_${lang}`]   || step.sub_en   || '';
  const url    = step.storage_path || '';
  const ytId   = getYouTubeId(url);
  const isMp4  = isDirectVideoUrl(url);
  const thumb  = step.thumbnail_path || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : null);

  return /* html */`
    <div class="process-step-card rounded-xl overflow-hidden flex-shrink-0 w-[260px] sm:w-auto bg-white/10 border border-white/15 backdrop-blur-xs" role="listitem">

      <!-- Video / Placeholder area -->
      <div class="video-placeholder aspect-[9/14] sm:aspect-video relative group bg-[#1B4170]/70 overflow-hidden">

        ${isMp4 ? `
          <!-- Direct MP4 Video (silent loop, click to toggle controls/sound) -->
          <video
            src="${url}"
            ${thumb ? `poster="${thumb}"` : ''}
            class="factory-mp4-video absolute inset-0 w-full h-full object-cover cursor-pointer"
            autoplay
            muted
            loop
            playsinline
            preload="metadata"
          ></video>
          <button type="button" class="mp4-sound-btn absolute bottom-2.5 right-2.5 z-10 px-2.5 py-1 rounded-full bg-black/60 hover:bg-black/80 text-white text-[10px] font-semibold flex items-center gap-1 transition">
            <span>Sound / Controls</span>
          </button>
        ` : ytId ? `
          <!-- YouTube embed — loads on click -->
          <div class="yt-embed-wrapper absolute inset-0 cursor-pointer" data-ytid="${ytId}">
            ${thumb ? `<img src="${thumb}" alt="${title}" class="w-full h-full object-cover">` : ''}
            <div class="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-black/20 transition-colors">
              <div class="w-12 h-12 rounded-full bg-white/95 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                <svg class="w-5 h-5 text-[#27598A] ml-0.5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5v14l11-7z"/>
                </svg>
              </div>
            </div>
          </div>
        ` : `
          <!-- Placeholder until MP4 or URL is added in admin -->
          <div class="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4">
            <div class="w-12 h-12 rounded-full border border-[#FCD34D]/50 flex items-center justify-center bg-white/5">
              <span class="font-heading text-xl text-[#FCD34D]">${step.step_number}</span>
            </div>
            <span class="text-white/50 text-[11px] uppercase tracking-widest text-center">
              ${lang === 'ml' ? 'വീഡിയോ ഉടൻ വരും' : 'Video Coming Soon'}
            </span>
          </div>
        `}

        <!-- Step number badge -->
        <div class="absolute top-3 left-3 w-7 h-7 rounded-full bg-[#FCD34D] flex items-center justify-center z-10 shadow">
          <span class="text-[#1B4170] text-xs font-bold">${step.step_number}</span>
        </div>
      </div>

      <!-- Label -->
      <div class="p-4">
        <p class="text-white font-semibold text-sm leading-snug mb-1">${title}</p>
        ${sub ? `<p class="text-white/70 text-xs leading-relaxed">${sub}</p>` : ''}
      </div>
    </div>
  `;
}

/**
 * After rendering cards, wire up YouTube click-to-play and MP4 controls toggle.
 */
export function initYouTubeEmbeds() {
  document.querySelectorAll('.yt-embed-wrapper').forEach(wrapper => {
    wrapper.addEventListener('click', () => {
      const id = wrapper.dataset.ytid;
      if (!id) return;
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`;
      iframe.className = 'absolute inset-0 w-full h-full';
      iframe.setAttribute('frameborder', '0');
      iframe.setAttribute('allow', 'autoplay; encrypted-media; fullscreen');
      iframe.setAttribute('allowfullscreen', '');
      wrapper.replaceWith(iframe);
    });
  });

  document.querySelectorAll('.mp4-sound-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const video = btn.parentElement.querySelector('video');
      if (!video) return;
      video.muted = !video.muted;
      video.controls = true;
      btn.remove();
    });
  });
}

/**
 * Build 5 placeholder step objects (used before DB data loads).
 */
export function buildPlaceholderSteps(lang = 'en') {
  const steps = {
    en: ['Ingredient Selection','Cleaning & Sorting','Drying','Grinding','Packaging'],
    ml: ['ചേരുവ തിരഞ്ഞെടുക്കൽ','ശുചീകരണം','ഉണക്കൽ','പൊടിക്കൽ','പാക്കേജിംഗ്'],
  };
  const subs = {
    en: ['Carefully chosen from trusted farms','Sorted by hand for purity','Sun-dried for natural preservation','Ground fresh for full flavour','Sealed hygienically for freshness'],
    ml: ['വിശ്വസ്ത കർഷകരിൽ നിന്ന്','കൈകൊണ്ട് തരംതിരിക്കൽ','വെയിലത്ത് ഉണക്കൽ','പുതുതായി പൊടിക്കൽ','ശുചിയായി പൊതിയൽ'],
  };
  return (steps[lang] || steps.en).map((title, i) => ({
    step_number:    i + 1,
    title_en:       steps.en[i],
    title_ml:       steps.ml[i],
    sub_en:         subs.en[i],
    sub_ml:         subs.ml[i],
    storage_path:   null,
    thumbnail_path: null,
  }));
}
