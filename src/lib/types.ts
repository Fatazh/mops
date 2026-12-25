export interface WeddingEvent {
  id: string;
  tag: string;
  title: string;
  date: string;
  time: string;
  venue: string;
  address: string;
  startUtc: string;
  endUtc: string;
  mapsUrl: string;
  photo?: string;
}

export interface StoryMilestone {
  year: string;
  title: string;
  text: string;
}

export interface InvitationRecord {
  id: string;
  slug: string;
  couple_short: string;
  wedding_date: string;
  date_label_long: string;
  date_label_short: string;
  opening_quote: string;
  opening_cite: string;
  hero_photo: string;
  couple_photo: string;
  detail_photo: string;
  /** Tidak ada selama kolom song belum dibuat di Supabase */
  song?: string;
  /** Tidak ada selama kolom gallery belum dibuat di Supabase */
  gallery?: string[];
  bride_name: string;
  bride_parents: string;
  groom_name: string;
  groom_parents: string;
  events: WeddingEvent[];
  story: StoryMilestone[];
  is_published: boolean;
}

export interface InvitationViewModel {
  record: InvitationRecord;
  heroPhotoUrl: string;
  heroOgUrl: string;
  couplePhotoUrl: string;
  detailPhotoUrl: string;
  songUrl: string;
  galleryUrls: string[];
  isDemoFallback: boolean;
}

export interface WishRecord {
  id: string;
  invitation: string;
  sender_name: string;
  message: string;
  created: string;
}
