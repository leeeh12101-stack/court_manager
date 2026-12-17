// 예약전 푸시 서버(worker/race-push.js) 시험 — 가짜 fetch로 1분 실행 한 번을 흉내
import { tick, plan } from "../worker/race-push.js";
import { generateKeyPairSync } from "node:crypto";
let pass = 0, fail = 0;
const eq = (n, a, b) => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A === B) pass++; else { fail++; console.log("✗", n, "\n  got ", A, "\n  want", B) } };
const MIN = 60000, ms = Date.UTC(2026, 11, 18, 0, 0, 0);
const R = { id: "c1_20261218", clubId: "c1", ms, join: { u1: "가", u2: "나", u3: "다", u4: "라" }, asg: { "19-20_1": ["u1", "u2"], "19-20_2": ["u3"] }, res: {}, sent: {} };
const CL = { name: "목요", race: { al: [5, 1], on: 1 } };
const ids = L => L.map(x => x.id).sort();
eq("5분 전: 참여자·담당 전원", ids(plan(R, CL, ms - 5 * MIN + 3000)), ["a5_u1", "a5_u2", "a5_u3", "a5_u4"]);
eq("담당이면 칸 이름", plan(R, CL, ms - 5 * MIN).find(x => x.u === "u3").body, "내 담당 2번 코트 · 19–20시");
eq("이미 보낸 건 다시 안 보냄", plan({ ...R, sent: { a5_u1: 1 } }, CL, ms - 5 * MIN).length, 3);
eq("6분 전엔 없음", plan(R, CL, ms - 6 * MIN).length, 0);
eq("1분 전", ids(plan(R, CL, ms - MIN)).length, 4);
eq("꺼진 클럽은 안 보냄", plan(R, { race: { on: 0 } }, ms - 5 * MIN).length, 0);
const R2 = { ...R, res: { u1: { r: "ok", k: "19-20_1" } } };
eq("잡았어요 → 같은 칸 응답 전에게", ids(plan(R2, CL, ms + MIN)), ["k_u1_u2"]);
eq("3분 뒤 결과 요청(이미 잡힌 칸은 빼고)", ids(plan(R2, CL, ms + 4 * MIN)), ["k_u1_u2", "rq_u3"]);
// tick 전체
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const V = x => typeof x === "number" ? { integerValue: String(x) } : typeof x === "string" ? { stringValue: x } : Array.isArray(x) ? { arrayValue: { values: x.map(V) } } : { mapValue: { fields: Object.fromEntries(Object.entries(x).map(([k, v]) => [k, V(v)])) } };
const sent = [], commits = [];
const F = async (url, o) => { const b = o && o.body && o.body[0] === "{" ? JSON.parse(o.body) : null, J = j => ({ status: 200, json: async () => j, text: async () => JSON.stringify(j) });
  if (url.includes("oauth2")) return J({ access_token: "T" });
  if (url.endsWith(":runQuery")) return J([{ document: { name: "projects/p1/databases/(default)/documents/courtRaces/c1_20261218", fields: V((({ id, ...x }) => x)(R)).mapValue.fields } }]);
  if (url.endsWith(":batchGet")) return J([{ found: { name: "p/clubs/c1", fields: V(CL).mapValue.fields } }, { found: { name: "p/pushTokens/u1", fields: V({ d: { da: "t1", db: "old" } }).mapValue.fields } }, { found: { name: "p/pushTokens/u3", fields: V({ d: { dc: "t3" } }).mapValue.fields } }]);
  if (url.includes("messages:send")) { if (b.message.token === "old") return { status: 404, text: async () => "UNREGISTERED" }; sent.push(b.message.token + ":" + b.message.data.c); return J({}) }
  if (url.endsWith(":commit")) { commits.push(b.writes.map(w => [w.update.name.split("/").pop(), w.updateMask.fieldPaths[0]])); return J({}) }
  return J({}) };
const r = await tick({ SA: JSON.stringify({ project_id: "p1", client_email: "x@p1", private_key: privateKey }) }, F, ms - 5 * MIN + 2000);
eq("tick 결과", r, { rounds: 1, sent: 3, dead: 1 });
eq("기기별로 보냄", sent, ["t1:c1", "t3:c1"]);
eq("보낸 기록·죽은 주소 정리", commits[0], [["c1_20261218", "sent"], ["u1", "d.db"]]);
console.log(`\n${fail ? "❌" : "✅"} 통과 ${pass} · 실패 ${fail}`);
if (fail) process.exit(1);
