import { Info } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DISCLAIMER, SOURCE_NOTICE } from "@/lib/constants";

// 3단계 빈 화면. 4단계에서 ① 내 정보 입력 화면으로 바뀐다.
const screens = [
  { no: "①", title: "내 정보 입력", desc: "학과, 이수 학기, 학점, 학사경고 여부, 어학성적, 희망 국가" },
  { no: "②", title: "판정 결과", desc: "대학별 가능 · 조건부 · 불가와 이유, 부족한 점, 대안" },
  { no: "③", title: "관리자", desc: "교환지 엑셀 업로드, AI 정리 결과 검수 · 공개" },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-4 py-12">
      <div className="flex flex-col gap-2">
        <Badge variant="secondary">준비 중</Badge>
        <h1 className="text-2xl font-bold">교환학생 지원 가능 판정</h1>
        <p className="text-muted-foreground">
          2027학년도 1학기 정규학기 해외파견 1차 선발(34개국 129개 대학, 404명 내외) 기준으로 대학별 지원 가능 여부를
          안내하는 서비스를 준비하고 있습니다.
        </p>
      </div>

      <div className="grid gap-3">
        {screens.map((s) => (
          <Card key={s.no} className="gap-2 py-4">
            <CardHeader className="px-4">
              <CardTitle>
                {s.no} {s.title}
              </CardTitle>
              <CardDescription>{s.desc}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Alert>
        <Info />
        <AlertTitle>안내</AlertTitle>
        <AlertDescription>{DISCLAIMER}</AlertDescription>
      </Alert>

      <Card className="py-4">
        <CardContent className="px-4 text-xs text-muted-foreground">{SOURCE_NOTICE}</CardContent>
      </Card>
    </main>
  );
}
