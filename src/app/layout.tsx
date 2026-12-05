import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "교환학생 지원 가능 판정",
  description: "부산대 2027-1 정규학기 해외파견 1차 선발 기준으로 대학별 지원 가능 여부를 안내합니다.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
