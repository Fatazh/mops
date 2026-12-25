<script lang="ts">
  import { Spring } from 'svelte/motion';

  interface Props {
    photos: string[];
    coupleShort: string;
  }

  let { photos, coupleShort }: Props = $props();

  // Ganti adegan ala dalang: gunungan melintasi kelir, foto berikutnya melebur di belakangnya
  // sebagai bayangan dan makin berwarna seiring gunungan lewat.
  const PEEK = 30; // px gunungan yang mengintip di tepi, tanda bisa ditarik
  // damping = 2 * akar(stiffness): berhenti halus tanpa memantul
  const GLIDE = { stiffness: 0.008, damping: 0.18 };
  const FOLLOW = { stiffness: 0.12, damping: 0.7 };

  let index = $state(0);
  let dir = $state<-1 | 0 | 1>(0);
  const progress = new Spring(0, { ...GLIDE, precision: 0.002 });
  const rest = new Spring(1, { ...GLIDE, precision: 0.002 });
  let dragging = $state(false);
  let animating = $state(false);
  let width = $state(400);
  let height = $state(500);

  const many = $derived(photos.length > 1);
  const incoming = $derived((index + dir + photos.length) % photos.length);
  const layers = $derived(dir ? [...new Set([index, incoming])] : [index]);

  const p = $derived(Math.min(1, Math.max(0, progress.current)));
  const kayonH = $derived(height * 0.86);
  const kayonW = $derived(kayonH * 0.6025);
  const axis = $derived.by(() => {
    const start = width + kayonW / 2 - PEEK * rest.current;
    const end = -kayonW / 2;
    return dir === -1 ? end + p * (width + kayonW) : start + p * (end - start);
  });
  const tilt = $derived(Math.sin(p * Math.PI) * -4 * dir);

  const mask = $derived.by(() => {
    const soft = width * 0.24;
    const edges = [`transparent ${axis - soft}px`, `#000 ${axis + soft}px`];
    if (dir === -1) edges.splice(0, 2, `#000 ${axis - soft}px`, `transparent ${axis + soft}px`);
    return `linear-gradient(to right, ${edges.join(', ')})`;
  });

  /** Foto baru: bayangan ke warna. Foto lama: mundur sedikit. Keduanya diam tepat di akhir gerak. */
  function look(i: number): string {
    if (dir === 0) return '';
    if (i !== incoming) return `transform: scale(${1 + p * 0.05})`;
    const dark = (1 - p) ** 1.5;
    return `z-index: 2; mask-image: ${mask}; -webkit-mask-image: ${mask}; transform: scale(${1 + (1 - p) * 0.07}); filter: sepia(${dark * 0.8}) brightness(${1 - dark * 0.5})`;
  }

  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  async function settle(commit: boolean) {
    animating = true;
    Object.assign(progress, GLIDE);
    await progress.set(commit ? 1 : 0);
    if (commit) {
      index = incoming;
      rest.set(0, { instant: true });
    }
    dir = 0;
    progress.set(0, { instant: true });
    animating = false;
    if (commit) {
      preload();
      rest.target = 1;
    }
  }

  function go(to: -1 | 1) {
    if (!many || animating || dragging) return;
    if (reduced()) {
      index = (index + to + photos.length) % photos.length;
      return;
    }
    dir = to;
    settle(true);
  }

  function preload() {
    for (const step of [1, -1]) new Image().src = photos[(index + step + photos.length) % photos.length];
  }

  let startX = 0;
  let pointer: number | null = null;

  function down(event: PointerEvent) {
    if (!many || animating || pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    startX = event.clientX;
    preload();
  }

  function move(event: PointerEvent) {
    if (event.pointerId !== pointer || reduced()) return;
    const dx = event.clientX - startX;
    if (!dragging) {
      if (Math.abs(dx) < 8) return;
      dragging = true;
      Object.assign(progress, FOLLOW);
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    }
    dir = dx < 0 ? 1 : -1;
    progress.target = Math.min(1, Math.abs(dx) / (width * 0.85));
  }

  function up(event: PointerEvent) {
    if (event.pointerId !== pointer) return;
    pointer = null;
    const dx = event.clientX - startX;
    if (dragging) {
      dragging = false;
      settle(event.type === 'pointerup' && progress.target > 0.22);
    } else if (event.type === 'pointerup') {
      // Ketuk, atau geser saat animasi dimatikan di perangkat
      go(dx > 40 ? -1 : 1);
    }
  }
</script>

<div class="gallery">
  <!-- svelte-ignore a11y_no_static_element_interactions (tombol di bawah melayani papan ketik) -->
  <div
    class={['kelir', many && 'is-many', dragging && 'is-dragging']}
    bind:clientWidth={width}
    bind:clientHeight={height}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={up}
  >
    {#each layers as i (i)}
      <img
        src={photos[i]}
        alt={`Foto ${i + 1} dari ${photos.length}, ${coupleShort}`}
        class="photo"
        style={look(i)}
        draggable="false"
        loading="lazy"
        decoding="async"
      />
    {/each}
    <div class="lamp" style:opacity={dir ? Math.sin(p * Math.PI) : 0} aria-hidden="true"></div>
    {#if many}
      <img
        src="/images/gunungan.svg"
        alt=""
        class="kayon"
        draggable="false"
        style:width={`${kayonW}px`}
        style:height={`${kayonH}px`}
        style:transform={`translate3d(${axis - kayonW / 2}px, ${(height - kayonH) / 2}px, 0) rotate(${tilt}deg)`}
      />
    {/if}
  </div>

  {#if many}
    <div class="controls">
      <button type="button" class="btn btn-outline-brass" onclick={() => go(-1)}>Sebelumnya</button>
      <p class="count" aria-live="polite"><span class="sr">Foto </span>{index + 1} / {photos.length}</p>
      <button type="button" class="btn btn-outline-brass" onclick={() => go(1)}>Berikutnya</button>
    </div>
  {/if}
</div>

<style>
  .gallery {
    width: 100%;
    max-width: min(480px, calc((100svh - 12rem) * 0.75));
    min-width: min(100%, 260px);
    margin-inline: auto;
  }

  /* Latar yang sama di foto, supaya sisi kosong foto tidak memperlihatkan foto di bawahnya */
  .kelir,
  .photo {
    background: radial-gradient(ellipse at 50% 30%, #e9d3a2 0%, #a9793b 60%, #5d3318 100%);
  }

  .kelir {
    position: relative;
    aspect-ratio: 3 / 4;
    overflow: hidden;
    border: 1px solid rgba(223, 193, 132, 0.45);
    border-radius: 10px;
    touch-action: pan-y;
    user-select: none;
  }

  .kelir.is-many {
    cursor: grab;
  }

  .kelir.is-dragging {
    cursor: grabbing;
  }

  .photo {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain; /* jangan memotong: kepala mempelai bisa hilang */
  }

  .lamp {
    position: absolute;
    inset: 0;
    z-index: 3;
    background: radial-gradient(ellipse 70% 55% at 50% 22%, rgba(255, 206, 120, 0.3), transparent 75%);
    pointer-events: none;
  }

  .kayon {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 4;
    max-width: none;
    pointer-events: none;
    will-change: transform;
  }

  .controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-top: 1.25rem;
  }

  .controls .btn {
    padding-inline: 1.1rem;
  }

  .count {
    margin: 0;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    color: var(--linen);
  }

  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
</style>
