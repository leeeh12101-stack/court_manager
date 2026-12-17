// 코트 잡기 푸시 알림 서버(1107-28) — Cloudflare Workers 무료, 1분마다 실행
// 하는 일: 곧 열리는 courtRaces 회차를 찾아 FCM으로 알림 보내기
//  · 오픈 N분 전(클럽 설정 clubs.race.al) → 참여자·담당 전원
//  · 오픈 3분 뒤 → 결과를 아직 안 알린 담당자에게 "결과를 알려 주세요"
//  · 누가 칸을 잡으면 → 같은 칸 담당(아직 응답 전)에게 "OO님이 잡았어요"
// 보낸 기록은 회차 문서의 sent 맵(키: 종류_받는사람)에 남겨 두 번 보내지 않음
// 비밀값 SA = Firebase 서비스 계정 키(JSON 전체). 무료 플랜은 실행 한 번에 바깥 요청 50개까지 → 알림은 한 번에 최대 44개, 남으면 다음 분에 이어서
const MAX_SEND = 44;
const MIN = 60000;

let cache = { t: "", exp: 0 };
const b64u = s => btoa(s).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const bufU = b => b64u(String.fromCharCode(...new Uint8Array(b)));

async function token(sa, F) {
  if (cache.t && Date.now() < cache.exp) return cache.t;
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = b64u(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(head + "." + body));
  const r = await F("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=" + head + "." + body + "." + bufU(sig) });
  const j = await r.json(); if (!j.access_token) throw new Error("토큰 실패: " + JSON.stringify(j).slice(0, 200));
  cache = { t: j.access_token, exp: Date.now() + 50 * MIN }; return cache.t;
}

// Firestore REST 값 ↔ JS
export function dec(v) {
  if (!v) return null;
  if ("stringValue" in v) return v.stringValue; if ("integerValue" in v) return +v.integerValue; if ("doubleValue" in v) return +v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue; if ("nullValue" in v) return null; if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(dec);
  if ("mapValue" in v) { const o = {}; for (const [k, x] of Object.entries(v.mapValue.fields || {})) o[k] = dec(x); return o }
  return null;
}
const encV = x => typeof x === "number" ? (Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x }) : typeof x === "string" ? { stringValue: x } : typeof x === "boolean" ? { booleanValue: x } : { nullValue: null };
const docOf = d => { const o = {}; for (const [k, v] of Object.entries(d.fields || {})) o[k] = dec(v); return o };

const kl = k => { const i = String(k).indexOf("_"), t = String(k).slice(0, i), c = String(k).slice(i + 1), [s, e] = t.split("-"); return `${/^\d+$/.test(c) ? c + "번" : c} 코트 · ${s}–${e}시` };

// 회차 하나에서 보낼 알림 목록 만들기(순수 계산 — 시험 가능)
export function plan(r, club, now) {
  const c = (club && club.race) || {}, al = (c.al && c.al.length ? c.al : [5, 1]), sent = r.sent || {}, out = [];
  const asg = r.asg || {}, res = r.res || {}, join = r.join || {}, ms = +r.ms;
  if (!ms || c.on === 0) return out;
  const keyOf = u => Object.keys(asg).find(k => (asg[k] || []).includes(u)) || "";
  const who = [...new Set([...Object.keys(join), ...Object.values(asg).flat()])];
  const name = (club && club.name) || "클럽";
  for (const m of al) {
    const t = ms - m * MIN; if (now < t - 20000 || now > t + 90000) continue;
    for (const u of who) { const id = `a${m}_${u}`; if (sent[id]) continue; const k = keyOf(u);
      out.push({ id, u, title: `${m}분 뒤 코트 예약이 열려요`, body: k ? `내 담당 ${kl(k)}` : `${name} 코트 잡기`, tag: `${r.id}_a${m}` }) }
  }
  if (now >= ms + 3 * MIN && now < ms + 30 * MIN)
    for (const u of who) { const k = keyOf(u), id = `rq_${u}`; if (!k || res[u] || sent[id] || Object.values(res).some(v => v && v.r === "ok" && v.k === k)) continue;
      out.push({ id, u, title: "코트 잡으셨나요?", body: `${kl(k)} 결과를 알려 주세요`, tag: `${r.id}_rq` }) }
  if (now >= ms && now < ms + 40 * MIN)
    for (const [w, v] of Object.entries(res)) { if (!v || v.r !== "ok" || !v.k) continue;
      for (const u of asg[v.k] || []) { const id = `k_${w}_${u}`; if (u === w || res[u] || sent[id]) continue;
        out.push({ id, u, title: `${join[w] || "회원"}님이 잡았어요`, body: `${kl(v.k)} 확보 · 결과를 알려 주세요`, tag: `${r.id}_k_${w}` }) } }
  return out.map(x => ({ ...x, c: r.clubId }));
}

export async function tick(env, F = fetch, now = Date.now()) {
  const sa = typeof env.SA === "string" ? JSON.parse(env.SA) : env.SA, pid = sa.project_id;
  const base = `https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents`;
  const tk = await token(sa, F), H = { authorization: "Bearer " + tk, "content-type": "application/json" };
  // 1) 지금 무렵 열리는 회차(40분 전 ~ 11분 뒤)
  const q = await F(`${base}:runQuery`, { method: "POST", headers: H, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "courtRaces" }], where: { compositeFilter: { op: "AND", filters: [
    { fieldFilter: { field: { fieldPath: "ms" }, op: "GREATER_THAN_OR_EQUAL", value: { integerValue: String(now - 40 * MIN) } } },
    { fieldFilter: { field: { fieldPath: "ms" }, op: "LESS_THAN_OR_EQUAL", value: { integerValue: String(now + 11 * MIN) } } }] } }, limit: 20 } }) });
  const rows = (await q.json()).filter(x => x.document).map(x => ({ ...docOf(x.document), id: x.document.name.split("/").pop(), _name: x.document.name }));
  if (!rows.length) return { rounds: 0, sent: 0 };
  // 2) 클럽 설정 + 받는 사람 알림 주소를 한 번에
  const clubIds = [...new Set(rows.map(r => r.clubId))], uids = [...new Set(rows.flatMap(r => [...Object.keys(r.join || {}), ...Object.values(r.asg || {}).flat()]))];
  const names = [...clubIds.map(c => `projects/${pid}/databases/(default)/documents/clubs/${c}`), ...uids.map(u => `projects/${pid}/databases/(default)/documents/pushTokens/${u}`)];
  const bg = await F(`${base}:batchGet`, { method: "POST", headers: H, body: JSON.stringify({ documents: names }) });
  const clubs = {}, toks = {};
  for (const x of await bg.json()) { if (!x.found) continue; const id = x.found.name.split("/").pop(), d = docOf(x.found); if (x.found.name.includes("/clubs/")) clubs[id] = d; else toks[id] = d.d || {} }
  // 3) 보내기
  let n = 0; const marks = {}, dead = [];
  for (const r of rows) {
    for (const m of plan(r, clubs[r.clubId], now)) {
      const devs = Object.entries(toks[m.u] || {}).filter(([, t]) => t);
      if (!devs.length) { (marks[r._name] = marks[r._name] || { r, add: {} }).add[m.id] = now; continue }   // 알림 주소 없음 → 다음에 다시 보지 않게 표시
      if (n + devs.length > MAX_SEND) break;
      for (const [did, t] of devs) {
        n++;
        const s = await F(`https://fcm.googleapis.com/v1/projects/${pid}/messages:send`, { method: "POST", headers: H, body: JSON.stringify({ message: { token: t, data: { title: m.title, body: m.body, tag: m.tag, c: m.c || "" }, webpush: { headers: { Urgency: "high", TTL: "300" } } } }) });
        if (s.status === 404 || s.status === 400) { const e = await s.text(); if (/UNREGISTERED|INVALID_ARGUMENT|not a valid FCM/.test(e)) dead.push([m.u, did]) }
      }
      (marks[r._name] = marks[r._name] || { r, add: {} }).add[m.id] = now;
    }
    if (n >= MAX_SEND) break;
  }
  // 4) 보낸 기록 + 죽은 알림 주소 정리를 한 번에
  const writes = Object.entries(marks).map(([nm, { r, add }]) => { const all = { ...(r.sent || {}), ...add }, f = {}; for (const [k, v] of Object.entries(all)) f[k] = encV(v);
    return { update: { name: nm, fields: { sent: { mapValue: { fields: f } } } }, updateMask: { fieldPaths: ["sent"] }, currentDocument: { exists: true } } });
  dead.forEach(([u, did]) => writes.push({ update: { name: `projects/${pid}/databases/(default)/documents/pushTokens/${u}`, fields: {} }, updateMask: { fieldPaths: [`d.${did}`] }, currentDocument: { exists: true } }));
  if (writes.length) await F(`${base}:commit`, { method: "POST", headers: H, body: JSON.stringify({ writes }) });
  return { rounds: rows.length, sent: n, dead: dead.length };
}

export default {
  async scheduled(ev, env, ctx) { ctx.waitUntil(tick(env).then(r => { if (r.sent) console.log("보냄", JSON.stringify(r)) }).catch(e => console.log("오류", String(e)))) },
  async fetch() { return new Response("court-manager-push ok") },
};
