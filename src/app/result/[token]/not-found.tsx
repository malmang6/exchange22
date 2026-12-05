import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-3 px-4">
      <h1 className="text-xl font-bold">결과를 찾을 수 없습니다</h1>
      <p className="text-sm text-muted-foreground">주소가 정확한지 확인하세요. 결과 주소는 제출할 때 한 번 만들어집니다.</p>
      <Link href="/" className="text-sm underline">
        처음으로
      </Link>
    </main>
  );
}
