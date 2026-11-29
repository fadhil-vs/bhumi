/**
 * Bhumi Foods — Dynamic Content Service
 * Fetches Factory MP4 Videos, Physical Stores (2), and Iframe Videos from Supabase.
 * Falls back gracefully to defaults if tables are not yet created or offline.
 */

import { supabase, isSupabaseReady } from '../config/supabase.js';
import { buildPlaceholderSteps } from '../components/videoPlayer.js';

export const DEFAULT_STORES = [
  {
    id: 1,
    store_order: 1,
    name_en: 'Bhumi Foods Experience Center — Mundur',
    name_ml: 'ഭൂമി ഫുഡ്സ് എക്സ്പീരിയൻസ് സെന്റർ — മുണ്ടൂർ',
    badge_en: 'Open Monday – Saturday',
    address: 'Bhumi Foods Ind, 14/31D Peringannur, Mundur, Thrissur, Kerala 680545',
    phone: '+91 9744 033 555',
    hours: 'Mon–Sat: 8:30 AM – 6:30 PM (Sun Closed)',
    maps_url: 'https://www.google.com/maps/search/?api=1&query=Bhumi+Foods+Mundur+Thrissur+Kerala+680545',
    photo_url: '/assets/images/fact_product.webp',
    is_active: true,
  },
  {
    id: 2,
    store_order: 2,
    name_en: 'Bhumi Foods Outlet — Thrissur',
    name_ml: 'ഭൂമി ഫുഡ്സ് ഔട്ട്‌ലെറ്റ് — തൃശ്ശൂർ',
    badge_en: 'Open Monday – Saturday',
    address: 'Thrissur, Kerala',
    phone: '+91 9744 033 555',
    hours: 'Mon–Sat: 9:00 AM – 7:00 PM',
    maps_url: 'https://www.google.com/maps/search/?api=1&query=Bhumi+Foods+Thrissur+Kerala',
    photo_url: '/assets/images/spices.webp',
    is_active: true,
  },
];

/**
 * Normalize raw URL or <iframe> snippet into a clean embed URL.
 * Supports YouTube (watch, shorts, youtu.be, embed), Instagram (/reel/, /p/), Vimeo, or direct embed URLs.
 */
export function normalizeEmbedUrl(rawInput) {
  if (!rawInput) return '';
  let input = rawInput.trim();

  // Extract src if user pasted a full <iframe ... src="..."> tag
  const iframeSrcMatch = input.match(/src=["']([^"']+)["']/i);
  if (iframeSrcMatch) {
    input = iframeSrcMatch[1];
  }

  // YouTube
  const ytMatch = input.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/);
  if (ytMatch) {
    return `https://www.youtube.com/embed/${ytMatch[1]}?rel=0`;
  }

  // Instagram Reel / Post
  const igMatch = input.match(/instagram\.com\/(?:reel|p|tv)\/([a-zA-Z0-9_-]+)/);
  if (igMatch) {
    return `https://www.instagram.com/p/${igMatch[1]}/embed`;
  }

  // Vimeo
  const vimeoMatch = input.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }

  return input;
}

/** Fetch active factory process videos (MP4 or YouTube) */
export async function getFactoryVideos(lang = 'en') {
  const fallback = buildPlaceholderSteps(lang);
  if (!isSupabaseReady) return fallback;

  try {
    const { data, error } = await supabase
      .from('factory_videos')
      .select('*')
      .eq('is_active', true)
      .order('process_step', { ascending: true });

    if (error || !data || data.length === 0) return fallback;

    return data.map(row => ({
      step_number:    row.process_step,
      title_en:       row.title_en,
      title_ml:       row.title_ml,
      sub_en:         row.sub_en,
      sub_ml:         row.sub_ml,
      storage_path:   row.storage_path,
      thumbnail_path: row.thumbnail_path,
    }));
  } catch (err) {
    console.warn('[Content] factory_videos fallback:', err.message);
    return fallback;
  }
}

/** Fetch active physical stores (up to 2) */
export async function getPhysicalStores() {
  if (!isSupabaseReady) return DEFAULT_STORES;

  try {
    const { data, error } = await supabase
      .from('physical_stores')
      .select('*')
      .eq('is_active', true)
      .order('store_order', { ascending: true });

    if (error || !data || data.length === 0) return DEFAULT_STORES;
    return data;
  } catch (err) {
    console.warn('[Content] physical_stores fallback:', err.message);
    return DEFAULT_STORES;
  }
}

/** Fetch active iframe video embeds */
export async function getIframeVideos() {
  if (!isSupabaseReady) return [];

  try {
    const { data, error } = await supabase
      .from('iframe_videos')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data;
  } catch (err) {
    console.warn('[Content] iframe_videos fallback:', err.message);
    return [];
  }
}
