import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { prisma } from "@/lib/db";
import { Sidebar } from "@/components/sidebar";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Playbooks Kanban",
  description:
    "A kanban workspace where columns run WRITER Agent playbooks against tasks.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [boards, playbooks] = await Promise.all([
    prisma.board.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true },
    }),
    prisma.playbook.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geist.variable} ${geistMono.variable}`}
        style={{ fontFamily: "var(--font-geist)" }}
        suppressHydrationWarning
      >
        <div className="flex h-screen w-screen overflow-hidden">
          <Sidebar boards={boards} playbooks={playbooks} />
          <main className="flex-1 min-w-0 overflow-auto bg-[var(--color-bg)]">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
