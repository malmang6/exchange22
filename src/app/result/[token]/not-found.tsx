import { SearchX } from "lucide-react";
import Link from "next/link";

import { BrandBar } from "@/components/site-header";

export default function NotFound() {
  return (
    <>
      <BrandBar />
      <main className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center">
        <SearchX className="size-10 text-muted-foreground" />
        <h1 className="text-xl font-bold">결과를 찾을 수 없습니다</h1>
        <p className="text-sm text-muted-foreground">주소가 정확한지 확인하세요. 결과 주소는 제출할 때 한 번 만들어집니다.</p>
        <Link href="/" className="mt-2 text-sm font-medium text-primary hover:underline">
          처음으로
        </Link>
      </main>
    </>
  );
}
