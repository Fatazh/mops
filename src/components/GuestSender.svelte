<script lang="ts">
  import { DEFAULT_TEMPLATE, guestUrl, parseGuests, renderMessage, type Guest } from '../lib/guests';

  interface Props {
    slug: string;
    baseUrl: string;
    coupleShort: string;
    dateLabel: string;
    published: boolean;
  }

  let { slug, baseUrl, coupleShort, dateLabel, published }: Props = $props();

  // Nomor tamu hanya disimpan di browser ini, tidak dikirim ke server
  // svelte-ignore state_referenced_locally
  const storageKey = `tamu:${slug}`;

  function restore(): { guests: Guest[]; template: string } {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? '');
      return { guests: saved.guests, template: saved.template };
    } catch {
      return { guests: [], template: DEFAULT_TEMPLATE };
    }
  }

  const initial = restore();
  let guests = $state<Guest[]>(initial.guests);
  let template = $state(initial.template);
  let problems = $state<string[]>([]);
  let notice = $state<{ ok: boolean; text: string } | null>(null);
  let reading = $state(false);

  let next = $derived(guests.find((g) => !g.opened));
  let openedCount = $derived(guests.filter((g) => g.opened).length);
  let localLink = $derived(/^https?:\/\/(localhost|127\.|192\.168\.|10\.)/.test(baseUrl));

  function fail(text: string) {
    notice = { ok: false, text };
  }

  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ guests, template }));
    } catch {
      fail('Browser menolak menyimpan daftar. Tanda "sudah dibuka" akan hilang saat halaman ditutup.');
    }
  }

  function message(guest: Guest): string {
    return renderMessage(template, {
      nama: guest.name,
      mempelai: coupleShort,
      tanggal: dateLabel,
      link: guestUrl(baseUrl, guest.name),
    });
  }

  async function readFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    reading = true;
    notice = null;
    problems = [];
    try {
      const { readSheet } = await import('read-excel-file/browser');
      const result = parseGuests(await readSheet(file), guests);
      if (!result) {
        fail('Judul kolom tidak ditemukan. Baris judul harus berisi "Nama" dan "Nomor WA".');
      } else {
        problems = result.problems;
        if (result.guests.length === 0) {
          fail('Tidak ada tamu dengan nomor yang bisa dipakai. Daftar sebelumnya tidak diubah.');
        } else {
          guests = result.guests;
          notice = { ok: true, text: `${guests.length} tamu siap dikirimi.` };
          persist();
        }
      }
    } catch {
      fail('Berkas tidak bisa dibaca. Simpan dari Excel sebagai .xlsx lalu unggah kembali.');
    } finally {
      input.value = '';
      reading = false;
    }
  }

  function send(guest: Guest) {
    notice = null;
    if (!template.includes('{link}')) return fail('Isi pesan belum memuat {link}, jadi tamu tidak menerima tautan.');
    const url = `https://wa.me/${guest.phone}?text=${encodeURIComponent(message(guest))}`;
    // Tab bernama agar ratusan tamu tidak membuka ratusan tab
    if (!window.open(url, 'undangan-wa')) return fail('Browser memblokir jendela WhatsApp. Izinkan pop-up untuk halaman ini.');
    guest.opened = true;
    persist();
  }

  function clearAll() {
    if (!confirm(`Hapus ${guests.length} tamu dan tanda kirimnya dari browser ini?`)) return;
    guests = [];
    problems = [];
    notice = null;
    persist();
  }
</script>

<section id="kirim">
  <h2>Kirim undangan lewat WhatsApp</h2>
  <p class="lead">
    Unggah Excel dengan kolom <strong>Nama</strong> dan <strong>Nomor WA</strong>.
    <a href="/contoh-tamu.xlsx" download>Unduh contoh Excel</a>.
    Daftar tamu hanya tersimpan di browser ini.
  </p>

  <label>
    Daftar tamu (.xlsx)
    <input type="file" accept=".xlsx" disabled={reading} onchange={readFile} />
  </label>
  <p class={['notice', notice && !notice.ok && 'is-error']} role="status">{reading ? 'Membaca berkas' : (notice?.text ?? '')}</p>

  {#if problems.length > 0}
    <details open>
      <summary>{problems.length} baris dilewati, perbaiki di Excel lalu unggah kembali</summary>
      <ul>
        {#each problems as problem}<li>{problem}</li>{/each}
      </ul>
    </details>
  {/if}

  <label>
    Isi pesan
    <textarea rows="9" bind:value={template} onchange={persist}></textarea>
    <span class="hint">Terisi otomatis: {'{nama}'}, {'{mempelai}'}, {'{tanggal}'}, {'{link}'}</span>
  </label>

  {#if !published}
    <p class="notice is-error">Undangan belum bisa dibuka tamu. Centang di bagian Umum lalu simpan sebelum mengirim.</p>
  {/if}
  {#if localLink}
    <p class="notice is-error">Tautan masih mengarah ke {baseUrl}. Isi PUBLIC_SITE_URL dengan alamat website sebelum mengirim.</p>
  {/if}

  {#if guests.length > 0}
    <div class="next">
      <p class="count">{openedCount} dari {guests.length} chat sudah dibuka</p>
      {#if next}
        <p class="who">{next.name} <span>+{next.phone}</span></p>
        <pre>{message(next)}</pre>
        <button type="button" class="btn btn-marun" onclick={() => send(next)}>Kirim berikutnya</button>
        <p class="hint">Chat terbuka dengan pesan terisi. Tekan kirim di WhatsApp, lalu kembali ke sini.</p>
      {:else}
        <p class="who">Semua chat sudah dibuka</p>
      {/if}
    </div>

    <ul class="rows">
      {#each guests as guest (guest.phone)}
        <li>
          <span class="name">{guest.name} <small>+{guest.phone}</small></span>
          <button type="button" class="btn btn-outline-ink" aria-label={`${guest.opened ? 'Buka lagi' : 'Buka chat'} ${guest.name}`} onclick={() => send(guest)}>
            {guest.opened ? 'Buka lagi' : 'Buka chat'}
          </button>
        </li>
      {/each}
    </ul>
    <button type="button" class="btn btn-outline-ink danger" onclick={clearAll}>Hapus daftar tamu</button>
  {/if}
</section>

<style>
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1.25rem;
    justify-items: start;
    padding-block: 2.25rem 4rem;
  }

  h2,
  p,
  pre,
  ul {
    margin: 0;
  }

  h2 {
    font-size: 1.25rem;
    letter-spacing: -0.01em;
  }

  .lead,
  .hint,
  .count,
  .who span,
  small {
    color: var(--ink-muted);
  }

  .lead a {
    color: var(--ink);
  }

  label {
    display: grid;
    gap: 0.4rem;
    width: 100%;
    font-size: 0.9rem;
    font-weight: 600;
  }

  .hint,
  small,
  .who span {
    font-size: 0.85rem;
    font-weight: 400;
  }

  input,
  textarea {
    width: 100%;
    min-height: 44px;
    padding: 0.6rem 0.75rem;
    border: 1px solid #94867a;
    border-radius: 6px;
    background: #fffdf9;
    font-size: 1rem;
    font-weight: 400;
    line-height: 1.5;
  }

  textarea {
    resize: vertical;
  }

  .btn {
    border-radius: 6px;
    font-size: 0.92rem;
    letter-spacing: 0;
    text-transform: none;
  }

  .danger,
  .is-error {
    color: var(--terracotta);
  }

  .notice {
    font-size: 0.92rem;
    font-weight: 600;
    line-height: 1.4;
  }

  summary {
    display: flex;
    align-items: center;
    min-height: 44px;
    color: var(--terracotta);
    font-weight: 600;
    cursor: pointer;
  }

  details ul {
    padding-left: 1.2rem;
  }

  .next {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.75rem;
    justify-items: start;
    width: 100%;
    padding-block: 1.5rem;
    border-block: 1px solid var(--rule-ink);
  }

  .who {
    font-size: 1.25rem;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  pre {
    width: 100%;
    max-height: 15rem;
    padding: 1rem;
    overflow-y: auto;
    border-radius: 6px;
    background: var(--parchment);
    font: inherit;
    font-size: 0.9rem;
    line-height: 1.55;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .rows {
    width: 100%;
    max-height: 26rem;
    padding: 0;
    overflow-y: auto;
    list-style: none;
  }

  .rows li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding-block: 0.5rem;
    border-bottom: 1px solid var(--rule-ink);
  }

  .rows .btn {
    flex-shrink: 0;
  }

  .name {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  small {
    display: block;
  }
</style>
