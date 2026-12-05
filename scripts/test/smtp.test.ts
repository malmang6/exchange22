// Gmail(SMTP) 발송 시험: 가짜 SMTP 서버로 성공·로그인 실패·재시도 없음 확인
// 실행: node --conditions=react-server --import tsx scripts/test/smtp.test.ts
import assert from "node:assert/strict";
import net from "node:net";

const PORT = 4104;
const GOOD_PASS = "abcdabcdabcdabcd";
let connections = 0;
const received: { from: string; to: string[]; data: string }[] = [];

const server = net.createServer((sock) => {
  connections++;
  let mode: "cmd" | "data" | "authUser" | "authPass" = "cmd";
  let buf = "";
  let cur = { from: "", to: [] as string[], data: "" };
  let user = "";
  const send = (l: string) => sock.write(l + "\r\n");
  send("220 mock ESMTP");
  sock.on("data", (chunk) => {
    buf += chunk.toString("utf8");
    let i;
    while ((i = buf.indexOf("\r\n")) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 2);
      if (mode === "data") {
        if (line === ".") {
          received.push(cur);
          cur = { from: "", to: [], data: "" };
          mode = "cmd";
          send("250 OK queued");
        } else cur.data += line + "\n";
        continue;
      }
      if (mode === "authUser") { user = Buffer.from(line, "base64").toString(); mode = "authPass"; send("334 UGFzc3dvcmQ6"); continue; }
      if (mode === "authPass") {
        mode = "cmd";
        send(Buffer.from(line, "base64").toString() === GOOD_PASS && user ? "235 Accepted" : "535 5.7.8 Username and Password not accepted");
        continue;
      }
      const cmd = line.toUpperCase();
      if (cmd.startsWith("EHLO") || cmd.startsWith("HELO")) { sock.write("250-mock\r\n250 AUTH LOGIN PLAIN\r\n"); }
      else if (cmd.startsWith("AUTH PLAIN")) {
        const parts = Buffer.from(line.split(" ")[2] ?? "", "base64").toString().split("\0");
        send(parts[2] === GOOD_PASS ? "235 Accepted" : "535 5.7.8 Username and Password not accepted");
      } else if (cmd.startsWith("AUTH LOGIN")) { mode = "authUser"; send("334 VXNlcm5hbWU6"); }
      else if (cmd.startsWith("MAIL FROM")) { cur.from = line; send("250 OK"); }
      else if (cmd.startsWith("RCPT TO")) { cur.to.push(line); send("250 OK"); }
      else if (cmd === "DATA") { mode = "data"; send("354 go"); }
      else if (cmd === "QUIT") { send("221 bye"); sock.end(); }
      else send("250 OK");
    }
  });
});
async function main() {
await new Promise<void>((r) => server.listen(PORT, "127.0.0.1", r));

Object.assign(process.env, {
  GMAIL_USER: "virtual.sender@example.com",
  GMAIL_APP_PASSWORD: "abcd abcd abcd abcd", // 공백 포함으로 넣어도 됨
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: String(PORT),
  SMTP_SECURE: "false",
  APP_BASE_URL: "https://exchange22.vercel.app",
});
const { sendMail, resultMail, mailProvider, MailError } = await import("../../src/server/mail");

assert.equal(mailProvider(), "gmail");
const m = resultMail({ token: "t".repeat(32), counts: { 가능: 1, 조건부: 0, 불가: 0 }, aiSummary: null, issues: [] });
await sendMail({ to: "virtual.student@example.com", ...m, idempotencyKey: "tok-result" });
assert.equal(received.length, 1);
assert.match(received[0].from, /virtual\.sender@example\.com/);
assert.match(received[0].to[0], /virtual\.student@example\.com/);
assert.match(received[0].data, /X-Entity-Ref-ID: tok-result/);
assert.match(received[0].data, /^Subject: /m);
console.log("✔ Gmail 발송: 보내는 주소·받는 주소·본문 전달, 앱 비밀번호 공백 무시");

process.env.GMAIL_APP_PASSWORD = "wrongwrongwrong1";
const before = connections;
await assert.rejects(
  sendMail({ to: "virtual.student@example.com", ...m, idempotencyKey: "tok-result2" }),
  (e: unknown) => e instanceof MailError && /Gmail 로그인 실패/.test(e.message),
);
assert.equal(connections - before, 1, "실패해도 다시 접속하지 않음");
assert.equal(received.length, 1);
console.log("✔ 로그인 실패 → 알아볼 수 있는 오류, 자동 재시도 없음");

delete process.env.GMAIL_USER;
assert.equal(mailProvider(), "resend");
console.log("✔ Gmail 값이 없으면 Resend 사용");
server.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
