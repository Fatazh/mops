<script lang="ts">
  import type { WishRecord } from '../lib/types';

  interface Props {
    invitationId: string;
    initialWishes: WishRecord[];
    initialGuestName?: string;
    isDemoFallback?: boolean;
  }

  let {
    invitationId,
    initialWishes = [],
    initialGuestName = '',
    isDemoFallback = false,
  }: Props = $props();

  let wishes = $state<WishRecord[]>([]);
  let senderName = $state('');
  let message = $state('');
  let submitting = $state(false);
  let feedback = $state<{ type: 'ok' | 'error'; text: string } | null>(null);

  $effect(() => {
    wishes = [...initialWishes];
  });

  $effect(() => {
    if (!senderName && initialGuestName) {
      senderName = initialGuestName;
    }
  });

  const MAX_NAME = 80;
  const MAX_MSG = 500;

  function formatDate(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Baru saja';
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    feedback = null;

    const cleanName = senderName.trim();
    const cleanMsg = message.trim();

    if (!cleanName) {
      feedback = { type: 'error', text: 'Mohon tuliskan nama Bapak/Ibu/Saudara/i terlebih dahulu.' };
      return;
    }
    if (cleanName.length > MAX_NAME) {
      feedback = { type: 'error', text: `Nama maksimal ${MAX_NAME} karakter.` };
      return;
    }
    if (!cleanMsg) {
      feedback = { type: 'error', text: 'Mohon tuliskan doa atau ucapan terlebih dahulu.' };
      return;
    }
    if (cleanMsg.length > MAX_MSG) {
      feedback = { type: 'error', text: `Ucapan maksimal ${MAX_MSG} karakter.` };
      return;
    }

    submitting = true;
    try {
      const res = await fetch('/api/wishes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invitation: invitationId,
          sender_name: cleanName,
          message: cleanMsg,
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        wish?: WishRecord;
      };

      if (!res.ok || !payload.ok || !payload.wish) {
        feedback = {
          type: 'error',
          text: payload.error || 'Ucapan belum dapat dikirim. Silakan coba kembali.',
        };
        return;
      }

      wishes = [payload.wish, ...wishes];
      message = '';
      feedback = {
        type: 'ok',
        text: isDemoFallback
          ? 'Terima kasih atas doa restunya (tersimpan sementara dalam mode pratinjau lokal).'
          : 'Terima kasih atas doa dan ucapan hangatnya.',
      };
    } catch {
      feedback = {
        type: 'error',
        text: 'Koneksi sedang terganggu. Mohon periksa jaringan lalu kirim kembali.',
      };
    } finally {
      submitting = false;
    }
  }
</script>

<div class="wishes-layout">
  <form class="wishes-form" onsubmit={handleSubmit} novalidate>
    <div class="field">
      <div class="field-head">
        <label for="wish-name">Nama Lengkap</label>
        <span class="counter">{senderName.length}/{MAX_NAME}</span>
      </div>
      <input
        id="wish-name"
        name="sender_name"
        type="text"
        maxlength={MAX_NAME}
        placeholder="Contoh: Keluarga Besar Bapak Ahmad"
        bind:value={senderName}
        required
        autocomplete="name"
      />
    </div>

    <div class="field">
      <div class="field-head">
        <label for="wish-message">Doa &amp; Ucapan</label>
        <span class="counter">{message.length}/{MAX_MSG}</span>
      </div>
      <textarea
        id="wish-message"
        name="message"
        rows="4"
        maxlength={MAX_MSG}
        placeholder="Tuliskan doa restu untuk kedua mempelai..."
        bind:value={message}
        required
      ></textarea>
    </div>

    {#if feedback}
      <p class={['feedback', feedback.type === 'ok' ? 'feedback-ok' : 'feedback-err']} role="status">
        {feedback.text}
      </p>
    {/if}

    <button type="submit" class="btn btn-marun submit-btn" disabled={submitting}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
        <path d="M22 2L11 13" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M22 2l-7 20-4-9-9-4 20-7z" stroke-linejoin="round" />
      </svg>
      <span>{submitting ? 'Mengirim Ucapan...' : 'Kirim Ucapan'}</span>
    </button>

    {#if isDemoFallback}
      <p class="demo-note">
        Mode pratinjau aktif karena tabel Supabase belum siap atau belum terhubung. Setelah <code>supabase_schema.sql</code> dijalankan, ucapan akan tersimpan permanen.
      </p>
    {/if}
  </form>

  <div class="wishes-list-wrap" aria-live="polite">
    <div class="list-head">
      <span class="list-title">Untaian Doa</span>
      <span class="list-count">{wishes.length} ucapan</span>
    </div>

    {#if wishes.length === 0}
      <div class="empty-state">
        <p>Belum ada ucapan tertulis. Jadilah yang pertama melangitkan doa untuk kedua mempelai.</p>
      </div>
    {:else}
      <ul class="wishes-list">
        {#each wishes as wish (wish.id)}
          <li class="wish-card">
            <div class="wish-meta">
              <strong class="wish-sender">{wish.sender_name}</strong>
              <time class="wish-date" datetime={wish.created}>{formatDate(wish.created)}</time>
            </div>
            <p class="wish-body">{wish.message}</p>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</div>

<style>
  .wishes-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr);
    gap: clamp(1.75rem, 4vw, 3rem);
    align-items: start;
  }

  .wishes-form {
    background: var(--linen);
    border: 1px solid var(--rule-ink);
    border-top: 2px solid var(--brass);
    padding: clamp(1.5rem, 3.5vw, 2.25rem);
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .field-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
  }

  label {
    font-size: 0.78rem;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--marun);
  }

  .counter {
    font-size: 0.72rem;
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }

  input,
  textarea {
    width: 100%;
    min-height: 44px;
    padding: 0.75rem 0.9rem;
    background: #fffdf9;
    border: 1px solid rgba(58, 17, 24, 0.2);
    border-radius: 4px;
    font-size: 0.95rem;
    color: var(--ink);
    transition: border-color 180ms ease, box-shadow 180ms ease;
  }

  textarea {
    resize: vertical;
    min-height: 120px;
    line-height: 1.6;
  }

  input:focus,
  textarea:focus {
    outline: none;
    border-color: var(--brass);
    box-shadow: 0 0 0 3px rgba(194, 155, 87, 0.18);
  }

  .feedback {
    margin: 0;
    padding: 0.75rem 0.95rem;
    border-radius: 4px;
    font-size: 0.86rem;
    line-height: 1.5;
  }

  .feedback-ok {
    background: rgba(194, 155, 87, 0.15);
    color: var(--marun);
    border-left: 3px solid var(--brass);
  }

  .feedback-err {
    background: rgba(154, 52, 38, 0.12);
    color: var(--terracotta);
    border-left: 3px solid var(--terracotta);
  }

  .submit-btn {
    width: 100%;
    min-height: 48px;
  }

  .submit-btn:disabled {
    opacity: 0.65;
    cursor: wait;
  }

  .demo-note {
    margin: 0;
    font-size: 0.76rem;
    color: var(--ink-muted);
    line-height: 1.55;
  }

  .wishes-list-wrap {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .list-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding-bottom: 0.7rem;
    border-bottom: 1px solid var(--rule-ink);
  }

  .list-title {
    font-family: var(--font-display);
    font-size: 1.5rem;
    font-weight: 600;
    color: var(--marun);
  }

  .list-count {
    font-size: 0.78rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-muted);
  }

  .empty-state {
    padding: 2rem 1.5rem;
    border: 1px dashed rgba(58, 17, 24, 0.24);
    color: var(--ink-muted);
    text-align: center;
    font-size: 0.92rem;
  }

  .empty-state p {
    margin: 0;
  }

  .wishes-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
    max-height: 520px;
    overflow-y: auto;
    padding-right: 0.25rem;
  }

  .wish-card {
    padding: 1.15rem 1.25rem;
    background: var(--linen);
    border: 1px solid rgba(58, 17, 24, 0.1);
    border-left: 2px solid var(--brass);
  }

  .wish-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.35rem 1rem;
    margin-bottom: 0.45rem;
  }

  .wish-sender {
    font-family: var(--font-display);
    font-size: 1.22rem;
    font-weight: 600;
    color: var(--marun);
    word-break: break-word;
  }

  .wish-date {
    font-size: 0.74rem;
    color: var(--ink-muted);
    white-space: nowrap;
  }

  .wish-body {
    margin: 0;
    font-size: 0.92rem;
    color: var(--ink);
    line-height: 1.65;
    white-space: pre-wrap;
    word-break: break-word;
  }

  @media (max-width: 820px) {
    .wishes-layout {
      grid-template-columns: 1fr;
    }

    .wishes-list {
      max-height: none;
    }
  }
</style>
