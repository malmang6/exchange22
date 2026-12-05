import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "관리자 · 교환학생 지원 가능 판정",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
