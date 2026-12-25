<script lang="ts">
  import { onMount } from 'svelte';
  import { createClient } from '@supabase/supabase-js';
  import GuestSender from './GuestSender.svelte';
  import { longDate, shortDate, timeRange, toWibInput, wibToIcs, wibToIso } from '../lib/admin';
  import type { InvitationRecord, StoryMilestone, WeddingEvent } from '../lib/types';

  interface Props {
    supabaseUrl: string;
    supabaseKey: string;
    bucket: string;
    siteUrl: string;
  }

  type EventForm = WeddingEvent & { start: string; end: string };
  type Form = Omit<InvitationRecord, 'events' | 'story'> & {
    events: EventForm[];
    story: StoryMilestone[];
  };
  type PhotoField = 'hero_photo' | 'couple_photo' | 'detail_photo';

  let { supabaseUrl, supabaseKey, bucket, siteUrl }: Props = $props();
  // svelte-ignore state_referenced_locally
  const supabase = createClient(supabaseUrl, supabaseKey);

  let email = $state('');
  let password = $state('');
  let forms = $state<Form[]>([]);
  let selected = $state(0);
  let view = $state<'loading' | 'login' | 'form'>('loading');
  let busy = $state(false);
  let notice = $state<{ ok: boolean; text: string } | null>(null);

  let form = $derived(forms[selected]);

  const PHOTOS: { field: PhotoField; label: string; fallback: string }[] = [
    { field: 'couple_photo', label: 'Foto mempelai (tegak 3:4)', fallback: '/images/couple-portrait.webp' },
    { field: 'hero_photo', label: 'Foto utama dan pratinjau WhatsApp (mendatar)', fallback: '/images/hero-pendopo.webp' },
    { field: 'detail_photo', label: 'Foto detail di Jejak Cerita (4:3)', fallback: '/images/detail-melati.webp' },
  ];

  const GALLERY_MAX = 20;

  function fail(text: string) {
    notice = { ok: false, text };
  }

  function photoUrl(value: string | undefined, fallback = ''): string {
    if (!value) return fallback;
    if (/^https?:\/\//i.test(value) || value.startsWith('/')) return value;
    return supabase.storage.from(bucket).getPublicUrl(value).data.publicUrl;
  }

  async function load() {
    const { data, error } = await supabase.from('invitations').select('*').order('created_at');
    if (error) {
      view = 'login';
      return fail('Data gagal dimuat. Periksa koneksi lalu masuk kembali.');
    }
    forms = data.map((row) => ({
      ...row,
      wedding_date: toWibInput(row.wedding_date),
      events: (row.events as WeddingEvent[]).map((ev) => ({
        ...ev,
        start: toWibInput(ev.startUtc ?? ''),
        end: toWibInput(ev.endUtc ?? ''),
      })),
    }));
    view = 'form';
  }

  onMount(async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) await load();
    else view = 'login';
  });

  async function login(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    notice = null;
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    password = '';
    if (error) {
      fail(error.status === 400 ? 'Email atau kata sandi salah.' : 'Gagal masuk. Coba kembali sebentar lagi.');
    } else if (data.user.app_metadata.role !== 'admin') {
      await supabase.auth.signOut();
      fail('Akun ini belum menjadi admin. Jalankan supabase_admin.sql untuk email ini, lalu masuk kembali.');
    } else {
      await load();
    }
    busy = false;
  }

  async function logout() {
    await supabase.auth.signOut({ scope: 'local' });
    forms = [];
    notice = null;
    view = 'login';
  }

  /** Foto ponsel bisa belasan MB; kecilkan di browser agar undangan tetap ringan. */
  async function compress(file: File): Promise<Blob> {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff'; // PNG transparan menjadi putih, bukan hitam
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob'))), 'image/jpeg', 0.8),
    );
  }

  /** Path di Storage, atau null bila unggahan ditolak. Melempar bila berkas bukan gambar. */
  async function putPhoto(file: File, name: string): Promise<string | null> {
    const blob = await compress(file);
    // shortcut: foto lama tetap di Storage, hapus manual di dashboard bila kuota penuh
    const path = `${form.slug}/${name}-${Date.now()}.jpg`;
    const { error } = await supabase.storage
      .from(bucket)
      .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
    return error ? null : path;
  }

  async function uploadGallery(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = '';
    const gallery = form.gallery;
    if (!files.length || !gallery) return;
    if (gallery.length + files.length > GALLERY_MAX) return fail(`Galeri paling banyak ${GALLERY_MAX} foto.`);
    busy = true;
    const failed: string[] = [];
    for (const [i, file] of files.entries()) {
      notice = { ok: true, text: `Mengunggah foto ${i + 1} dari ${files.length}` };
      const path = await putPhoto(file, 'galeri').catch(() => null);
      if (path) gallery.push(path);
      else failed.push(file.name);
    }
    busy = false;
    if (failed.length) fail(`Gagal diunggah: ${failed.join(', ')}. Foto lain sudah masuk, tekan Simpan.`);
    else notice = { ok: true, text: 'Foto galeri terunggah. Tekan Simpan agar tampil di undangan.' };
  }

  function movePhoto(from: number, to: number) {
    form.gallery!.splice(to, 0, ...form.gallery!.splice(from, 1));
  }

  async function upload(event: Event, name: string, apply: (path: string) => void) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    busy = true;
    notice = null;
    try {
      const path = await putPhoto(file, name);
      if (!path) {
        fail('Foto gagal diunggah. Periksa koneksi atau masuk kembali.');
      } else {
        apply(path);
        notice = { ok: true, text: 'Foto terunggah. Tekan Simpan agar tampil di undangan.' };
      }
    } catch {
      fail('Foto tidak bisa dibaca. Gunakan berkas JPG atau PNG.');
    } finally {
      input.value = '';
      busy = false;
    }
  }

  async function uploadSong(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const ext = file.name.match(/\.(mp3|m4a)$/i)?.[1].toLowerCase();
    if (!ext) return fail('Lagu harus berupa berkas MP3 atau M4A.');
    if (file.size > 10 * 1024 * 1024) return fail('Lagu lebih dari 10 MB. Potong atau kecilkan dulu, idealnya di bawah 3 MB.');
    busy = true;
    notice = null;
    const path = `${form.slug}/lagu-${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from(bucket)
      .upload(path, file, { contentType: ext === 'mp3' ? 'audio/mpeg' : 'audio/mp4', cacheControl: '31536000' });
    busy = false;
    if (error) return fail('Lagu gagal diunggah. Periksa koneksi atau masuk kembali.');
    form.song = path;
    notice = { ok: true, text: 'Lagu terunggah. Tekan Simpan agar diputar di undangan.' };
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    notice = null;
    const wrong = form.events.find((ev) => ev.end <= ev.start);
    if (wrong) return fail(`Jam selesai "${wrong.title}" harus setelah jam mulai.`);

    busy = true;
    const { id, wedding_date, events, ...rest } = $state.snapshot(form) as Form;
    const { data, error } = await supabase
      .from('invitations')
      .update({
        couple_short: rest.couple_short,
        opening_quote: rest.opening_quote,
        opening_cite: rest.opening_cite,
        hero_photo: rest.hero_photo,
        couple_photo: rest.couple_photo,
        detail_photo: rest.detail_photo,
        // undefined (kolom belum ada) tidak ikut terkirim
        song: rest.song,
        gallery: rest.gallery,
        bride_name: rest.bride_name,
        bride_parents: rest.bride_parents,
        groom_name: rest.groom_name,
        groom_parents: rest.groom_parents,
        is_published: rest.is_published,
        story: rest.story,
        wedding_date: wibToIso(wedding_date),
        date_label_long: longDate(wedding_date),
        date_label_short: shortDate(wedding_date),
        events: events.map(({ start, end, ...ev }) => ({
          ...ev,
          date: longDate(start),
          time: timeRange(start, end),
          startUtc: wibToIcs(start),
          endUtc: wibToIcs(end),
        })),
      })
      .eq('id', id)
      .select('id');
    busy = false;
    // RLS menolak update tanpa error: hasilnya nol baris.
    if (error || data.length !== 1) {
      return fail('Perubahan belum tersimpan. Periksa koneksi, atau keluar lalu masuk kembali.');
    }
    notice = { ok: true, text: 'Tersimpan. Undangan sudah diperbarui.' };
  }

  function addEvent() {
    form.events.push({
      id: `acara-${Date.now()}`,
      tag: '', title: '', date: '', time: '', venue: '', address: '',
      startUtc: '', endUtc: '', mapsUrl: '', photo: '',
      start: form.wedding_date, end: '',
    });
  }
</script>

{#snippet status()}
  <p class={['notice', notice && !notice.ok && 'is-error']} role="status">{notice?.text ?? ''}</p>
{/snippet}

{#snippet photoInput(label: string, src: string, name: string, apply: (path: string) => void)}
  <label class="photo">
    {label}
    {#if src}<img {src} alt="" />{/if}
    <input type="file" accept="image/*" disabled={busy} onchange={(e) => upload(e, name, apply)} />
  </label>
{/snippet}

{#if view === 'loading'}
  <p class="plain">Memuat data undangan.</p>
{:else if view === 'login'}
  <div class="login">
    <form onsubmit={login}>
      <h1>Admin Undangan</h1>
      <p class="lead">Masuk untuk mengubah data mempelai, acara, dan foto.</p>
      <label>Email <input type="email" bind:value={email} required autocomplete="username" /></label>
      <label>Kata sandi <input type="password" bind:value={password} required autocomplete="current-password" /></label>
      <button class="btn btn-marun" disabled={busy}>{busy ? 'Memeriksa' : 'Masuk'}</button>
      {@render status()}
    </form>
    <img src="/images/detail-melati.webp" alt="" />
  </div>
{:else if !form}
  <p class="plain">Belum ada undangan. Jalankan <code>supabase_schema.sql</code> terlebih dahulu, lalu muat ulang halaman ini.</p>
{:else}
  <header>
    <h1>{form.couple_short}</h1>
    {#if forms.length > 1}
      <select bind:value={selected} aria-label="Pilih undangan">
        {#each forms as item, i (item.id)}<option value={i}>{item.slug}</option>{/each}
      </select>
    {/if}
    <a class="btn btn-outline-ink" href={`/${form.slug}`} target="_blank">Lihat undangan</a>
    <button type="button" class="btn btn-outline-ink" onclick={logout}>Keluar</button>
  </header>

  <div class="workspace">
    <nav aria-label="Bagian formulir">
      <a href="#umum">Umum</a>
      <a href="#mempelai">Mempelai</a>
      <a href="#foto">Foto</a>
      <a href="#galeri">Galeri</a>
      <a href="#lagu">Lagu</a>
      <a href="#acara">Acara</a>
      <a href="#cerita">Cerita</a>
      <a href="#kirim">Kirim WA</a>
    </nav>

    <div class="content">
    <form onsubmit={save}>
      <section id="umum">
        <h2>Umum</h2>
        <div class="fields">
          <label>Nama panggilan berdua <input bind:value={form.couple_short} required /></label>
          <label>Tanggal dan jam hitung mundur (WIB) <input type="datetime-local" bind:value={form.wedding_date} required /></label>
          <label class="check"><input type="checkbox" bind:checked={form.is_published} /> Undangan bisa dibuka tamu</label>
          <label class="wide">Ayat atau kutipan <textarea rows="4" bind:value={form.opening_quote}></textarea></label>
          <label>Sumber kutipan <input bind:value={form.opening_cite} /></label>
        </div>
      </section>

      <section id="mempelai">
        <h2>Mempelai</h2>
        <div class="fields">
          <fieldset>
            <legend>Mempelai wanita</legend>
            <label>Nama lengkap <input bind:value={form.bride_name} /></label>
            <label>Orang tua <textarea rows="2" bind:value={form.bride_parents}></textarea></label>
          </fieldset>
          <fieldset>
            <legend>Mempelai pria</legend>
            <label>Nama lengkap <input bind:value={form.groom_name} /></label>
            <label>Orang tua <textarea rows="2" bind:value={form.groom_parents}></textarea></label>
          </fieldset>
        </div>
      </section>

      <section id="foto">
        <h2>Foto</h2>
        <p class="lead">Foto dikecilkan otomatis. Tekan Simpan setelah mengunggah.</p>
        <div class="fields">
          {#each PHOTOS as p (p.field)}
            {@render photoInput(p.label, photoUrl(form[p.field], p.fallback), p.field, (path) => (form[p.field] = path))}
          {/each}
        </div>
      </section>

      <section id="galeri">
        <h2>Galeri</h2>
        {#if form.gallery === undefined}
          <p class="notice is-error">Kolom galeri belum ada di database. Jalankan SQL ini di Supabase, lalu muat ulang halaman:</p>
          <code>alter table public.invitations add column if not exists gallery jsonb not null default '[]'::jsonb;</code>
        {:else}
          <p class="lead">Pilih beberapa foto sekaligus, paling banyak {GALLERY_MAX}. Foto tampil utuh tanpa dipotong; foto tegak 3:4 paling pas. Tekan Simpan setelah selesai.</p>
          <label>
            Tambah foto galeri
            <input type="file" accept="image/*" multiple disabled={busy} onchange={uploadGallery} />
          </label>
          <ol class="gallery">
            {#each form.gallery as path, i (path)}
              <li>
                <img src={photoUrl(path)} alt={`Foto galeri ${i + 1}`} loading="lazy" />
                <div class="actions">
                  <button type="button" class="btn btn-outline-ink" disabled={i === 0} aria-label={`Majukan foto ${i + 1}`} onclick={() => movePhoto(i, i - 1)}>Maju</button>
                  <button type="button" class="btn btn-outline-ink danger" aria-label={`Hapus foto ${i + 1}`} onclick={() => form.gallery!.splice(i, 1)}>Hapus</button>
                </div>
              </li>
            {:else}
              <li class="lead">Belum ada foto. Bagian galeri belum tampil di undangan.</li>
            {/each}
          </ol>
        {/if}
      </section>

      <section id="lagu">
        <h2>Lagu</h2>
        {#if form.song === undefined}
          <p class="notice is-error">Kolom lagu belum ada di database. Jalankan SQL ini di Supabase, lalu muat ulang halaman:</p>
          <code>alter table public.invitations add column if not exists song text not null default '';</code>
        {:else}
          <p class="lead">Diputar berulang setelah tamu menekan Buka Undangan. Idealnya di bawah 3 MB. Tekan Simpan setelah mengunggah.</p>
          <label>
            Berkas lagu (MP3 atau M4A)
            <input type="file" accept=".mp3,.m4a" disabled={busy} onchange={uploadSong} />
          </label>
          {#if form.song}
            <audio controls preload="metadata" src={photoUrl(form.song)}></audio>
            <button type="button" class="btn btn-outline-ink" onclick={() => (form.song = '')}>Lepas lagu</button>
          {:else}
            <p class="lead">Belum ada lagu. Undangan memakai nada gamelan bawaan.</p>
          {/if}
        {/if}
      </section>

      <section id="acara">
        <h2>Acara</h2>
        {#each form.events as ev, i (ev)}
          <div class="item fields">
            <label>Nama acara <input bind:value={ev.title} required /></label>
            <label>Keterangan kecil <input bind:value={ev.tag} placeholder="Prosesi Pertama" /></label>
            <label>Mulai (WIB) <input type="datetime-local" bind:value={ev.start} required /></label>
            <label>Selesai (WIB) <input type="datetime-local" bind:value={ev.end} required /></label>
            <label>Tempat <input bind:value={ev.venue} required /></label>
            <label>Alamat <input bind:value={ev.address} /></label>
            <label class="wide">Tautan Google Maps <input type="url" bind:value={ev.mapsUrl} placeholder="https://maps.app.goo.gl/" /></label>
            {@render photoInput('Foto acara (opsional)', photoUrl(ev.photo), 'acara', (path) => (ev.photo = path))}
            <div class="actions">
              {#if ev.photo}
                <button type="button" class="btn btn-outline-ink" onclick={() => (ev.photo = '')}>Lepas foto</button>
              {/if}
              <button type="button" class="btn btn-outline-ink danger" onclick={() => form.events.splice(i, 1)}>Hapus acara</button>
            </div>
          </div>
        {:else}
          <p class="lead">Belum ada acara. Tambahkan akad atau resepsi.</p>
        {/each}
        <button type="button" class="btn btn-outline-ink" onclick={addEvent}>Tambah acara</button>
      </section>

      <section id="cerita">
        <h2>Jejak cerita</h2>
        {#each form.story as item, i (item)}
          <div class="item fields">
            <label>Judul <input bind:value={item.title} required /></label>
            <label>Tahun <input bind:value={item.year} inputmode="numeric" /></label>
            <label class="wide">Cerita <textarea rows="3" bind:value={item.text}></textarea></label>
            <div class="actions">
              <button type="button" class="btn btn-outline-ink danger" onclick={() => form.story.splice(i, 1)}>Hapus cerita</button>
            </div>
          </div>
        {:else}
          <p class="lead">Belum ada cerita.</p>
        {/each}
        <button type="button" class="btn btn-outline-ink" onclick={() => form.story.push({ year: '', title: '', text: '' })}>Tambah cerita</button>
      </section>

      <div class="savebar">
        {@render status()}
        <button class="btn btn-marun" disabled={busy}>{busy ? 'Memproses' : 'Simpan'}</button>
      </div>
    </form>

    {#key form.slug}
      <GuestSender
        slug={form.slug}
        baseUrl={`${siteUrl}/${form.slug}`}
        coupleShort={form.couple_short}
        dateLabel={form.wedding_date ? longDate(form.wedding_date) : ''}
        published={form.is_published}
      />
    {/key}
    </div>
  </div>
{/if}

<style>
  h1,
  h2,
  .lead,
  .notice {
    margin: 0;
  }

  h1 {
    font-size: 1.5rem;
    line-height: 1.2;
    letter-spacing: -0.02em;
  }

  h2 {
    font-size: 1.25rem;
    letter-spacing: -0.01em;
  }

  .lead {
    color: var(--ink-muted);
  }

  .plain {
    margin: 0;
    padding: 2rem clamp(1.25rem, 4.5vw, 3rem);
  }

  /* Alat kerja: sudut kecil dan huruf biasa, bukan pil kapital seperti di undangan */
  .btn {
    border-radius: 6px;
    font-size: 0.92rem;
    letter-spacing: 0;
    text-transform: none;
  }

  .btn:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  .danger {
    color: var(--terracotta);
  }

  .login {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
    min-height: 100svh;
  }

  .login form {
    display: grid;
    gap: 1.1rem;
    align-content: center;
    width: min(100%, 440px);
    margin-inline: auto;
    padding: 2rem 1.25rem;
  }

  .login > img {
    width: 100%;
    height: 100%;
    max-height: 100svh;
    object-fit: cover;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem;
    padding: 1rem clamp(1.25rem, 4.5vw, 3rem);
    border-bottom: 1px solid var(--rule-ink);
  }

  header h1 {
    flex: 1 1 12rem;
  }

  header select {
    width: auto;
  }

  .workspace {
    display: grid;
    grid-template-columns: 11rem minmax(0, 820px);
    gap: clamp(1.5rem, 5vw, 4.5rem);
    padding-inline: clamp(1.25rem, 4.5vw, 3rem);
  }

  .content {
    min-width: 0;
  }

  nav {
    position: sticky;
    top: 0;
    align-self: start;
    display: grid;
    padding-block: 2rem;
  }

  nav a {
    display: flex;
    align-items: center;
    min-height: 44px;
    color: var(--ink-muted);
    font-weight: 600;
    text-decoration: none;
  }

  nav a:hover {
    color: var(--ink);
  }

  section {
    display: grid;
    gap: 1.25rem;
    justify-items: start;
    padding-block: 2.25rem;
    border-bottom: 1px solid var(--rule-ink);
    scroll-margin-top: 0;
  }

  .fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.1rem 1.25rem;
    align-items: start;
    width: 100%;
  }

  .wide,
  .actions {
    grid-column: 1 / -1;
  }

  .item + .item {
    padding-top: 1.75rem;
    border-top: 1px dashed rgba(42, 18, 21, 0.28);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
  }

  fieldset {
    display: grid;
    gap: 1.1rem;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    margin-bottom: 0.75rem;
    padding: 0;
    color: var(--terracotta);
    font-weight: 600;
  }

  label {
    display: grid;
    gap: 0.4rem;
    min-width: 0;
    font-size: 0.9rem;
    font-weight: 600;
  }

  .check {
    display: flex;
    align-items: center;
    align-self: end;
    min-height: 44px;
  }

  .check input {
    width: 20px;
    height: 20px;
    accent-color: var(--marun);
  }

  input:not([type='checkbox']),
  textarea,
  select {
    width: 100%;
    min-width: 0;
    min-height: 44px;
    padding: 0.6rem 0.75rem;
    border: 1px solid #94867a;
    border-radius: 6px;
    background: #fffdf9;
    font-size: 1rem;
    font-weight: 400;
  }

  textarea {
    resize: vertical;
    line-height: 1.5;
  }

  .photo img {
    width: 100%;
    height: 220px;
    border-radius: 6px;
    background: var(--parchment);
    object-fit: contain;
  }

  .gallery {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 1.25rem 1rem;
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .gallery li.lead {
    grid-column: 1 / -1;
  }

  .gallery img {
    display: block;
    width: 100%;
    aspect-ratio: 3 / 4;
    margin-bottom: 0.5rem;
    border-radius: 6px;
    background: var(--parchment);
    object-fit: contain;
  }

  .gallery .btn {
    flex: 1;
    padding-inline: 0.5rem;
  }

  code {
    overflow-wrap: anywhere;
  }

  audio {
    width: 100%;
  }

  .photo input,
  #galeri input,
  #lagu input {
    padding: 0.35rem;
    font-size: 0.85rem;
  }

  input::file-selector-button {
    min-height: 34px;
    margin-right: 0.6rem;
    padding-inline: 0.8rem;
    border: 0;
    border-radius: 4px;
    background: var(--parchment);
    color: var(--ink);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  .savebar {
    position: sticky;
    bottom: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding-block: 0.85rem;
    background: var(--cream);
    border-top: 1px solid var(--rule-ink);
  }

  .savebar .btn {
    flex-shrink: 0;
    margin-left: auto;
  }

  .notice {
    font-size: 0.92rem;
    font-weight: 600;
    line-height: 1.4;
  }

  .notice.is-error {
    color: var(--terracotta);
  }

  @media (max-width: 860px) {
    .login {
      grid-template-columns: 1fr;
      grid-template-rows: 1fr;
    }

    .login > img,
    nav {
      display: none;
    }

    .workspace {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-width: 600px) {
    .fields {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
