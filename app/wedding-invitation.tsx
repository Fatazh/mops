"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from "motion/react";

type Wish = {
  id: number | string;
  nama: string;
  pesan: string;
  asal: string;
};

const wedding = {
  bride: {
    short: "Putri",
    full: "Putri Aulia Rahmah",
    parents: "Putri dari Bapak Ahmad Hidayat & Ibu Siti Aminah",
  },
  groom: {
    short: "Majid",
    full: "Abdul Majid Alfarizi",
    parents: "Putra dari Bapak Yusuf Maulana & Ibu Nurhayati",
  },
  date: new Date("2026-12-12T08:00:00+07:00"),
  dateText: "Sabtu, 12 Desember 2026",
  venue: "Gedung Sabilulungan",
  address: "Jl. Raya Soreang No. 104, Kabupaten Bandung, Jawa Barat",
  mapsUrl: "https://maps.google.com/?q=Gedung+Sabilulungan+Soreang",
};

const initialWishes: Wish[] = [
  {
    id: "sample-1",
    nama: "Keluarga Besar Rahman",
    asal: "Bandung",
    pesan:
      "Barakallahu lakuma wa baraka ‘alaikuma wa jama‘a bainakuma fii khair.",
  },
  {
    id: "sample-2",
    nama: "Nadia & Keluarga",
    asal: "Jakarta",
    pesan: "Semoga menjadi keluarga yang sakinah, mawaddah, dan warahmah.",
  },
];

const reveal = {
  hidden: { opacity: 0, y: 42 },
  visible: { opacity: 1, y: 0 },
};

function Ornament({ className = "" }: { className?: string }) {
  return (
    <span className={`ornament ${className}`} aria-hidden="true">
      <i />
      <b />
      <i />
    </span>
  );
}

function SectionHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <motion.header
      className="section-heading"
      variants={reveal}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.35 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
    >
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <Ornament />
      {children}
    </motion.header>
  );
}

function Countdown() {
  const calculate = useCallback(() => {
    const distance = Math.max(0, wedding.date.getTime() - Date.now());
    return {
      Hari: Math.floor(distance / 86_400_000),
      Jam: Math.floor((distance / 3_600_000) % 24),
      Menit: Math.floor((distance / 60_000) % 60),
      Detik: Math.floor((distance / 1_000) % 60),
    };
  }, []);

  const [time, setTime] = useState(calculate);

  useEffect(() => {
    const timer = window.setInterval(() => setTime(calculate()), 1000);
    return () => window.clearInterval(timer);
  }, [calculate]);

  return (
    <div className="countdown" aria-label="Hitung mundur hari pernikahan">
      {Object.entries(time).map(([label, value], index) => (
        <motion.div
          className="countdown-item"
          key={label}
          initial={{ opacity: 0, scale: 0.75 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ delay: index * 0.08, type: "spring", stiffness: 140 }}
        >
          <strong>{String(value).padStart(2, "0")}</strong>
          <span>{label}</span>
        </motion.div>
      ))}
    </div>
  );
}

function Guestbook() {
  const env = (import.meta as ImportMeta & {
    env: Record<string, string | undefined>;
  }).env;
  const supabaseUrl = env.VITE_SUPABASE_URL?.replace(/\/$/, "");
  const supabaseKey = env.VITE_SUPABASE_ANON_KEY;
  const table = env.VITE_SUPABASE_TABLE || "ucapan";
  const configured = Boolean(supabaseUrl && supabaseKey);

  const [wishes, setWishes] = useState<Wish[]>(initialWishes);
  const [form, setForm] = useState({ nama: "", asal: "", pesan: "" });
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );

  const headers = useMemo(
    () => ({
      apikey: supabaseKey || "",
      Authorization: `Bearer ${supabaseKey || ""}`,
      "Content-Type": "application/json",
    }),
    [supabaseKey],
  );

  useEffect(() => {
    if (!configured) return;
    const controller = new AbortController();

    fetch(
      `${supabaseUrl}/rest/v1/${encodeURIComponent(table)}?select=id,nama,pesan,asal&order=id.desc&limit=24`,
      { headers, signal: controller.signal },
    )
      .then((response) => {
        if (!response.ok) throw new Error("Gagal mengambil ucapan");
        return response.json() as Promise<Wish[]>;
      })
      .then((data) => setWishes(data))
      .catch((error: Error) => {
        if (error.name !== "AbortError") setStatus("error");
      });

    return () => controller.abort();
  }, [configured, headers, supabaseUrl, table]);

  async function submitWish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!configured) {
      setStatus("error");
      return;
    }

    setStatus("sending");
    try {
      const response = await fetch(
        `${supabaseUrl}/rest/v1/${encodeURIComponent(table)}`,
        {
          method: "POST",
          headers: { ...headers, Prefer: "return=representation" },
          body: JSON.stringify({
            nama: form.nama.trim(),
            asal: form.asal.trim(),
            pesan: form.pesan.trim(),
          }),
        },
      );
      if (!response.ok) throw new Error("Gagal menyimpan ucapan");
      const [saved] = (await response.json()) as Wish[];
      setWishes((current) => [saved, ...current].slice(0, 24));
      setForm({ nama: "", asal: "", pesan: "" });
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  }

  return (
    <section className="section wishes-section" id="ucapan">
      <SectionHeading eyebrow="Doa yang baik" title="Kirim Ucapan">
        <p>
          Kehadiran dan doa restu Anda adalah hadiah paling berarti bagi kami.
        </p>
      </SectionHeading>

      <div className="wishes-grid">
        <motion.form
          className="wish-form paper-card"
          onSubmit={submitWish}
          initial={{ opacity: 0, x: -36 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.7 }}
        >
          <label>
            Nama
            <input
              required
              maxLength={60}
              value={form.nama}
              onChange={(event) =>
                setForm({ ...form, nama: event.target.value })
              }
              placeholder="Nama Anda"
            />
          </label>
          <label>
            Asal
            <input
              required
              maxLength={60}
              value={form.asal}
              onChange={(event) =>
                setForm({ ...form, asal: event.target.value })
              }
              placeholder="Kota / instansi"
            />
          </label>
          <label>
            Ucapan & doa
            <textarea
              required
              maxLength={500}
              rows={5}
              value={form.pesan}
              onChange={(event) =>
                setForm({ ...form, pesan: event.target.value })
              }
              placeholder="Tuliskan doa terbaik Anda…"
            />
          </label>
          <button className="primary-button full-button" disabled={status === "sending"}>
            {status === "sending" ? "Mengirim…" : "Kirim Ucapan"}
          </button>
          <div className="form-message" aria-live="polite">
            {status === "sent" && "Terima kasih, ucapan Anda telah tersimpan."}
            {status === "error" &&
              (configured
                ? "Ucapan belum berhasil dikirim. Silakan coba kembali."
                : "Sambungkan Supabase melalui file .env untuk mengaktifkan ucapan.")}
          </div>
        </motion.form>

        <motion.div
          className="wish-list"
          initial={{ opacity: 0, x: 36 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7 }}
        >
          <AnimatePresence initial={false}>
            {wishes.map((wish) => (
              <motion.article
                className="wish-card"
                key={wish.id}
                initial={{ opacity: 0, y: 16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                layout
              >
                <p>“{wish.pesan}”</p>
                <footer>
                  <strong>{wish.nama}</strong>
                  <span>{wish.asal}</span>
                </footer>
              </motion.article>
            ))}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}

export default function WeddingInvitation() {
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 28,
    restDelta: 0.001,
  });

  useEffect(() => {
    document.body.style.overflow = opened ? "" : "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [opened]);

  function openInvitation() {
    if (envelopeOpen) return;
    setEnvelopeOpen(true);
    window.setTimeout(() => setOpened(true), reducedMotion ? 80 : 1150);
    window.setTimeout(() => {
      document.getElementById("pembuka")?.focus({ preventScroll: true });
    }, reducedMotion ? 120 : 1450);
  }

  return (
    <main className="invitation-shell">
      <motion.div className="scroll-progress" style={{ scaleX }} />

      <AnimatePresence>
        {!opened && (
          <motion.section
            className="cover"
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0.1 : 0.65 }}
          >
            <div className="cover-pattern" aria-hidden="true" />
            <motion.div
              className="cover-copy"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9 }}
            >
              <p className="eyebrow light">The Wedding of</p>
              <h1>
                Putri <em>&</em> Majid
              </h1>
              <Ornament className="ornament-light" />
              <p className="cover-date">12 · 12 · 2026</p>
            </motion.div>

            <motion.div
              className={`envelope ${envelopeOpen ? "is-open" : ""}`}
              initial={{ opacity: 0, y: 80, rotate: -2 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ delay: 0.25, duration: 0.9, type: "spring" }}
            >
              <div className="envelope-letter">
                <span>بِسْمِ اللّٰهِ</span>
                <strong>P & M</strong>
              </div>
              <div className="envelope-back" />
              <div className="envelope-flap" />
              <div className="envelope-front" />
              <motion.button
                className="wax-seal"
                onClick={openInvitation}
                disabled={envelopeOpen}
                aria-label="Buka dan lihat undangan Putri dan Majid"
                whileHover={{ scale: 1.08, rotate: 4 }}
                whileTap={{ scale: 0.94 }}
              >
                <span>P<span aria-hidden="true">&</span>M</span>
              </motion.button>
            </motion.div>

            <motion.button
              className="open-button"
              onClick={openInvitation}
              disabled={envelopeOpen}
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 2.2, repeat: Infinity }}
            >
              <span className="button-icon" aria-hidden="true">✦</span>
              Lihat Undangan
            </motion.button>
          </motion.section>
        )}
      </AnimatePresence>

      <div className={opened ? "invitation revealed" : "invitation"} aria-hidden={!opened}>
        <section className="hero section" id="pembuka" tabIndex={-1}>
          <div className="batik-orb orb-one" aria-hidden="true" />
          <div className="batik-orb orb-two" aria-hidden="true" />
          <motion.div
            className="hero-inner"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={opened ? { opacity: 1, scale: 1 } : {}}
            transition={{ delay: reducedMotion ? 0 : 0.2, duration: 1.2 }}
          >
            <p className="arabic">بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ</p>
            <p className="eyebrow">Dengan memohon rahmat Allah SWT</p>
            <h1>
              Putri <em>&</em> Majid
            </h1>
            <p className="hero-intro">
              Kami mengundang Bapak/Ibu/Saudara/i untuk menjadi bagian dari
              hari bahagia kami.
            </p>
            <div className="hero-date-lockup">
              <span>Sabtu</span>
              <strong>12</strong>
              <span>Desember<br />2026</span>
            </div>
            <a className="text-link" href="#acara">Lihat detail acara <span>↓</span></a>
          </motion.div>
        </section>

        <section className="verse-section section">
          <motion.div
            className="verse-card"
            initial={{ opacity: 0, rotateX: 12, y: 50 }}
            whileInView={{ opacity: 1, rotateX: 0, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.9 }}
          >
            <div className="corner corner-tl" />
            <div className="corner corner-br" />
            <p className="arabic verse-arabic">
              وَمِنْ اٰيٰتِهٖٓ اَنْ خَلَقَ لَكُمْ مِّنْ اَنْفُسِكُمْ اَزْوَاجًا
            </p>
            <blockquote>
              “Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan
              pasangan-pasangan untukmu dari jenismu sendiri, agar kamu
              cenderung dan merasa tenteram kepadanya.”
            </blockquote>
            <cite>QS. Ar-Rum · 21</cite>
          </motion.div>
        </section>

        <section className="couple-section section">
          <SectionHeading eyebrow="Dua insan, satu tujuan" title="Mempelai" />
          <div className="couple-grid">
            {[wedding.bride, wedding.groom].map((person, index) => (
              <motion.article
                className="person-card"
                key={person.short}
                initial={{ opacity: 0, x: index === 0 ? -60 : 60 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.85, delay: index * 0.12 }}
              >
                <div className="portrait-placeholder" aria-hidden="true">
                  <span>{person.short.charAt(0)}</span>
                  <div className="portrait-motif" />
                </div>
                <p className="person-role">{index === 0 ? "Mempelai Wanita" : "Mempelai Pria"}</p>
                <h3>{person.full}</h3>
                <p>{person.parents}</p>
              </motion.article>
            ))}
            <motion.span
              className="couple-ampersand"
              initial={{ opacity: 0, scale: 0, rotate: -20 }}
              whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
              viewport={{ once: true }}
              transition={{ type: "spring", delay: 0.35 }}
              aria-hidden="true"
            >
              &
            </motion.span>
          </div>
        </section>

        <section className="date-section section" id="acara">
          <SectionHeading eyebrow="Insyaallah akan dilaksanakan" title="Hari Bahagia">
            <p>{wedding.dateText}</p>
          </SectionHeading>
          <Countdown />
          <div className="event-grid">
            <motion.article
              className="event-card"
              initial={{ opacity: 0, y: 35 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7 }}
            >
              <span className="event-number">01</span>
              <p className="eyebrow">Akad Nikah</p>
              <h3>08.00 — 10.00 WIB</h3>
              <p>Khidmat bersama keluarga dan sahabat terdekat.</p>
            </motion.article>
            <motion.article
              className="event-card featured"
              initial={{ opacity: 0, y: 35 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: 0.12 }}
            >
              <span className="event-number">02</span>
              <p className="eyebrow light">Resepsi</p>
              <h3>11.00 — 14.00 WIB</h3>
              <p>Merayakan awal perjalanan baru dalam hangatnya silaturahmi.</p>
            </motion.article>
          </div>
        </section>

        <section className="venue-section section">
          <div className="venue-layout">
            <motion.div
              className="venue-copy"
              initial={{ opacity: 0, x: -40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.3 }}
            >
              <p className="eyebrow light">Tempat berlangsung</p>
              <h2>{wedding.venue}</h2>
              <p>{wedding.address}</p>
              <a className="outline-button" href={wedding.mapsUrl} target="_blank" rel="noreferrer">
                Buka Peta <span aria-hidden="true">↗</span>
              </a>
            </motion.div>
            <motion.div
              className="venue-art"
              initial={{ opacity: 0, scale: 0.85, rotate: 4 }}
              whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.9 }}
              aria-hidden="true"
            >
              <div className="roof roof-back" />
              <div className="roof roof-front" />
              <div className="building">
                <i /><i /><i /><i /><i />
              </div>
            </motion.div>
          </div>
        </section>

        <section className="journey-section section">
          <SectionHeading eyebrow="Cerita yang bertumbuh" title="Perjalanan Kami" />
          <div className="timeline">
            {[
              ["2019", "Pertemuan", "Berawal dari perkenalan sederhana yang kemudian menjadi percakapan panjang."],
              ["2024", "Menetapkan Hati", "Kami belajar bahwa rumah bukan sekadar tempat, melainkan seseorang."],
              ["2026", "Menuju Ibadah", "Dengan restu keluarga, kami memilih berjalan bersama dalam ikatan pernikahan."],
            ].map(([year, title, copy], index) => (
              <motion.article
                key={year}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ delay: index * 0.12 }}
              >
                <span>{year}</span>
                <h3>{title}</h3>
                <p>{copy}</p>
              </motion.article>
            ))}
          </div>
        </section>

        <Guestbook />

        <footer className="closing section">
          <div className="closing-pattern" aria-hidden="true" />
          <motion.div
            initial={{ opacity: 0, y: 35 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
          >
            <p className="arabic">جَزَاكُمُ اللّٰهُ خَيْرًا</p>
            <h2>Terima Kasih</h2>
            <p>
              Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila
              Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.
            </p>
            <p className="closing-greeting">Wassalamu’alaikum Warahmatullahi Wabarakatuh</p>
            <h3>Putri <em>&</em> Majid</h3>
            <small>12 · 12 · 2026</small>
          </motion.div>
        </footer>
      </div>
    </main>
  );
}
