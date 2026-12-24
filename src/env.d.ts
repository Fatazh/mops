/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly SUPABASE_URL?: string;
  readonly SUPABASE_KEY?: string;
  readonly SUPABASE_ANON_KEY?: string;
  readonly PUBLIC_SUPABASE_URL?: string;
  readonly PUBLIC_SUPABASE_ANON_KEY?: string;
  readonly PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
  readonly SUPABASE_STORAGE_BUCKET?: string;
  readonly PUBLIC_SITE_URL?: string;
  readonly PUBLIC_DEFAULT_SLUG?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
