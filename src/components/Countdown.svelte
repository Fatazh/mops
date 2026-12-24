<script lang="ts">
  import { onMount } from 'svelte';

  interface Props {
    targetIso: string;
    dateLabel: string;
  }

  let { targetIso, dateLabel }: Props = $props();

  let days = $state(0);
  let hours = $state(0);
  let minutes = $state(0);
  let seconds = $state(0);
  let hasArrived = $state(false);

  function computeRemaining() {
    const target = new Date(targetIso).getTime();
    if (Number.isNaN(target)) return;
    const diff = target - Date.now();
    if (diff <= 0) {
      hasArrived = true;
      days = 0;
      hours = 0;
      minutes = 0;
      seconds = 0;
      return;
    }
    hasArrived = false;
    days = Math.floor(diff / (1000 * 60 * 60 * 24));
    hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    minutes = Math.floor((diff / (1000 * 60)) % 60);
    seconds = Math.floor((diff / 1000) % 60);
  }

  function pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  onMount(() => {
    computeRemaining();
    const id = window.setInterval(computeRemaining, 1000);
    return () => window.clearInterval(id);
  });
</script>

<div class="countdown-shell" role="timer" aria-live="off" aria-label={`Hitung mundur menuju ${dateLabel}`}>
  {#if hasArrived}
    <p class="arrived">Alhamdulillah, hari bahagia telah tiba.</p>
  {:else}
    <div class="countdown-grid">
      <div class="cd-cell">
        <span class="cd-num">{String(days).padStart(2, '0')}</span>
        <span class="cd-label">Hari</span>
      </div>
      <div class="cd-cell">
        <span class="cd-num">{pad(hours)}</span>
        <span class="cd-label">Jam</span>
      </div>
      <div class="cd-cell">
        <span class="cd-num">{pad(minutes)}</span>
        <span class="cd-label">Menit</span>
      </div>
      <div class="cd-cell">
        <span class="cd-num">{pad(seconds)}</span>
        <span class="cd-label">Detik</span>
      </div>
    </div>
  {/if}
</div>

<style>
  .countdown-shell {
    margin: 2rem auto 0;
    max-width: 640px;
  }

  .countdown-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: clamp(0.55rem, 2vw, 1rem);
  }

  .cd-cell {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: clamp(0.95rem, 2.5vw, 1.35rem) 0.5rem;
    background: var(--marun);
    color: var(--cream);
    border: 1px solid rgba(194, 155, 87, 0.35);
    border-radius: 6px;
  }

  .cd-num {
    font-family: var(--font-display);
    font-size: clamp(1.8rem, 5vw, 2.85rem);
    font-weight: 500;
    line-height: 1;
    color: var(--brass-bright);
    font-variant-numeric: tabular-nums;
  }

  .cd-label {
    margin-top: 0.45rem;
    font-size: 0.68rem;
    font-weight: 600;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: rgba(245, 239, 228, 0.74);
  }

  .arrived {
    text-align: center;
    font-family: var(--font-display);
    font-size: 1.65rem;
    color: var(--terracotta);
    margin: 0;
  }
</style>
