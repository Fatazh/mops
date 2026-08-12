import type { Metadata } from "next";
import WeddingInvitation from "./wedding-invitation";

export const metadata: Metadata = {
  title: "Putri & Majid — Undangan Pernikahan",
  description:
    "Dengan memohon rahmat dan rida Allah SWT, kami mengundang Anda untuk hadir di hari bahagia Putri dan Majid.",
};

export default function Home() {
  return <WeddingInvitation />;
}
