import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

import type { Metadata } from "next";
import { SERVICE_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: SERVICE_NAME,
  description: "부산대 2027-1 정규학기 해외파견 1차 선발 기준으로 대학별 지원 가능 여부(가능·조건부·불가)와 준비할 점을 안내합니다.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
