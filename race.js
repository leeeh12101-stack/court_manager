// 코트 잡기(1107-27, 이름 바꿈 1107-30) — 선착순 코트 예약을 담당 배정·알람·결과 표로 함께해요
// app.js에서 crInstall(도구)로 연결. 계산은 core.js(rc*), 설정은 clubs.race, 회차는 courtRaces/{클럽}_{오픈날짜}
// 화면: race 코트 잡기 · raceAsg 담당 배정(표에서 칸 누르기) · raceSet 설정
// 코트는 이름(문자열, "1"·"A"·"실내1"), cn = 전체 코트 이름 순서, courts = 노릴 코트. 시간대는 rg(범위)를 unit으로 나눈 slots
import { rcKey, rcKeys, rcEtc, rcOpenDay, rcAuto, rcCell, rcSplit, rcMerge, rcCn, rcGrow, rcSwap, ymd, ymdD } from "./core.js";

export function crInstall(X) {
  const { S, go, esc, toast, pop, ask } = X;
  // 다시 그리기(keepR는 입력칸 값을 되살리므로, 설정 화면은 코트 수·시간대 선택을 초안 값으로 다시 맞춤)
  const rr = () => { X.keepR(); const F = S.crf; if (S.screen !== "raceSet" || !F) return; const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v };
    set("crf_tot", F.cn.length); F.rg.forEach(([a, b], i) => { set("crf_rs" + i, a); set("crf_re" + i, b) }) };
  const SCR = ["race", "raceAsg", "raceSet"];
  const hh = h => String(h).padStart(2, "0");
  const sl = (s, e) => `${s}–${e}`;
  const pk = k => { const i = String(k).indexOf("_"), t = String(k).slice(0, i), c = String(k).slice(i + 1), [s, e] = t.split("-").map(Number); return { s, e, c } };
  const kl = k => { const p = pk(k); return `${rcCn(p.c)} 코트 · ${sl(p.s, p.e)}시` };
  const ks = k => { const p = pk(k); return `${sl(p.s, p.e)}시 · ${rcCn(p.c)}` };
  const NM = "코트 잡기";
  const toD = d => new Date(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6));
  const addD = (d, n) => { const x = toD(d); x.setDate(x.getDate() + n); return ymd(x) };
  const md = d => `${+d.slice(4, 6)}/${+d.slice(6)}(${X.DOW[toD(d).getDay()]})`;
  const openMs = (o, at) => { const [h, m] = String(at || "09:00").split(":").map(Number), x = toD(o); x.setHours(h || 0, m || 0, 0, 0); return x.getTime() };
  const qm = h => `<span class="qm" data-a="help" data-h="${h}">?</span>`;
  const me = () => S.user && S.user.uid;
  // slots는 Firestore에 [시작,끝,시작,끝…]로 펴서 저장(배열 안 배열 불가) → 읽을 때 [[시작,끝]…]
  const unf = s => Array.isArray((s || [])[0]) ? s : (s || []).reduce((o, v, i) => (i % 2 ? o[o.length - 1].push(v) : o.push([v]), o), []);
  // 예전 설정(코트 번호 숫자, cn 없음)도 그대로 읽기: cn 없으면 1~tot, courts는 문자열로 cn 순서대로
  const cfg = () => { const c = S.cur && S.cur.race; if (!c) return null; const cn = (c.cn && c.cn.length ? c.cn : rcGrow([], +c.tot || 8)).map(String), cs = (c.courts || []).map(String);
    return { ...c, slots: unf(c.slots), rg: c.rg ? unf(c.rg) : null, cn, courts: [...cn.filter(x => cs.includes(x)), ...cs.filter(x => !cn.includes(x))] } };
  const saveCfg = c => X.cfgSave({ ...c, slots: (c.slots || []).map(x => [x[0], x[1]]).flat(), rg: (c.rg || []).map(x => [x[0], x[1]]).flat() });
  const on = () => { const c = cfg(); return !!(c && c.on && (c.slots || []).length && (c.courts || []).length) };
  const staff = () => !!S.cur && X.can("race");
  // 지금 보여 줄 회차: 오픈 전이거나, 오픈 다음 날 자정까지는 지난 오픈
  const cur = () => { const c = cfg(); if (!c || !S.cur) return null; const o = rcOpenDay(c, new Date()); if (!o) return null; return { id: S.cur.id + "_" + o, open: o, at: c.at || "09:00", play: addD(o, +c.plus || 0), ms: openMs(o, c.at), end: toD(addD(o, 2)).getTime() } };
  const R = () => S.cr0 && S.cur && S.cr0.cid === S.cur.id ? S.cr0 : null;
  const rd = () => { const r = R(), k = cur(); return r && k && r.rid === k.id ? r.rd : null };
  const keysOf = () => { const c = cfg() || {}; return rcKeys((c.slots || []).slice().sort((a, b) => a[0] - b[0]), c.courts || []) };
  const myKey = d => { const u = me(), A = (d && d.asg) || {}; return keysOf().find(k => (A[k] || []).includes(u)) || null };
  const nm = (u, d) => ((d || rd() || {}).join || {})[u] || ((S.mem || []).find(m => m.uid === u) || {}).displayName || "회원";
  const reRender = () => { if (SCR.includes(S.screen) || (S.screen === "clubHome" && S.tab === "today")) rr() };

  // ---------- 읽기·쓰기
  async function load(force) {
    const k = cur(); if (!k) return; let r = R();
    if (r && r.rid === k.id && !force && (r.sub || r.st === "load" || Date.now() - r.at < 60000)) return;
    const same = r && r.rid === k.id;
    S.cr0 = r = { ...(same ? r : {}), cid: S.cur.id, rid: k.id, at: Date.now(), st: same ? r.st || "load" : "load", sub: same ? r.sub : null };
    if (!same) { r.rd = null; r.opd = 0 }
    try { const d = await X.rdGet(k.id); if (S.cr0 !== r) return; if (!r.sub) r.rd = d; r.st = "ok" } catch (e) { r.st = "err" }
    reRender();
  }
  const blank = (k, extra) => ({ clubId: S.cur.id, open: k.open, play: k.play, at: k.at, ms: k.ms, join: {}, asg: {}, pin: {}, res: {}, star: { ...((cfg() || {}).star || {}) }, ...extra, updatedAt: X.ts() });
  async function ensure(extra) {
    const k = cur(), r = R(); if (!k || !r) return false; if (r.rd) return true;
    const d = blank(k, extra || {}); await X.rdSet(k.id, d); r.rd = { ...d, updatedAt: null }; return true;
  }
  function subOn() {
    const r = R(), k = cur(); if (!r || !k || r.sub || r.rid !== k.id) return;
    r.sub = X.rdSub(k.id, d => { if (S.cr0 !== r) return; const old = r.rd; r.rd = d; r.st = "ok"; if (old && d) tell(old, d); reRender() });
  }
  function subOff() { const r = S.cr0; if (r && r.sub) { try { r.sub() } catch (e) { } r.sub = null } }
  // 누가 칸을 잡으면 바로 알려 주기(같은 칸 담당이면 빈 칸도 함께)
  function tell(old, d) {
    const u = me(), mk = myKey(d), O = old.res || {};
    Object.entries(d.res || {}).forEach(([w, v]) => {
      if (w === u || !v || v.r !== "ok" || (O[w] && O[w].r === "ok" && O[w].k === v.k)) return;
      let m = `${nm(w, d)}님이 ${kl(v.k)}을 잡았어요`;
      if (mk === v.k && !(d.res || {})[u]) { const emp = keysOf().filter(k => (d.asg || {})[k] && (d.asg[k] || []).length && rcCell(d.asg, d.res, k, true).st !== "ok"); if (emp.length) m += ` · 남은 칸 ${emp.map(kl).join(", ")}` }
      toast(m); buzz();
    });
  }

  // ---------- 시간 표시
  const cdT = ms => { const d = ms - Date.now(); if (d <= 0) return "오픈됐어요"; const s = Math.ceil(d / 1000);
    if (s >= 86400) return `D-${Math.ceil(d / 864e5)}`; if (s >= 3600) return `${Math.floor(s / 3600)}시간 ${Math.floor(s % 3600 / 60)}분 뒤`;
    return `${hh(Math.floor(s / 60))}:${hh(s % 60)}` };

  // ---------- 알람(앱이 열려 있을 때)
  const alKey = () => "cm_crl_" + (S.cur && S.cur.id), alOn = () => { try { return localStorage.getItem(alKey()) === "1" } catch (e) { return false } };
  const fired = (rid, m) => { try { const k = `cm_crf_${rid}_${m}`; if (localStorage.getItem(k)) return true; localStorage.setItem(k, "1"); return false } catch (e) { return false } };
  function buzz() { try { navigator.vibrate && navigator.vibrate([200, 100, 200]) } catch (e) { } }
  function beep() { try { const C = new (window.AudioContext || window.webkitAudioContext)(), o = C.createOscillator(), g = C.createGain(); o.frequency.value = 880; o.connect(g); g.connect(C.destination); g.gain.value = .2; o.start(); o.stop(C.currentTime + .35); setTimeout(() => C.close(), 600) } catch (e) { } }
  const pushed = () => { try { return !!localStorage.getItem("cm_pt") } catch (e) { return false } };
  async function notify(t, b, tag) {
    toast(t); buzz(); beep(); if (pushed()) return;   // 푸시가 켜져 있으면 폰 알림은 서버가 보냄(겹치지 않게)
    try { if (window.Notification && Notification.permission === "granted" && navigator.serviceWorker) { const r = await navigator.serviceWorker.ready; r.showNotification(t, { body: b, tag, renotify: true, vibrate: [200, 100, 200], icon: "icon-192.png", badge: "icon-192.png" }) } } catch (e) { }
  }
  function alarmTick(k, d, now) {
    if (!d || !alOn()) return; const u = me(), mk = myKey(d); if (!mk && !(d.join || {})[u]) return;
    for (const m of [...((cfg() || {}).al || [5, 1]), 0]) {
      const t = k.ms - m * 60000; if (now < t || now > t + 90000 || fired(k.id, m)) continue;
      notify(m ? `${m}분 뒤 코트 예약이 열려요` : "지금 코트 예약이 열렸어요", mk ? kl(mk) : (S.cur.name || ""), k.id + "_" + m);
    }
  }
  async function share(t) { try { if (navigator.share) { await navigator.share({ text: t }); return } await navigator.clipboard.writeText(t); toast("복사했어요. 카톡에 붙여넣어 주세요") } catch (e) { } }

  // ---------- 오늘 탭 카드
  function card() {
    if (!S.cur || !on()) return "";
    const k = cur(); if (!k) return ""; load();
    const d = rd(), u = me(), mk = d && myKey(d), now = Date.now(), opened = now >= k.ms, c = cfg(), near = !opened && k.ms - now < 10 * 60000;
    let st = "";
    if (d) {
      if (!opened) st = mk ? `<div class="crcl"><span>내 담당 <b>${kl(mk)}</b></span><span class="crcd${near ? " big" : ""}" data-crcd="${k.ms}">${cdT(k.ms)}</span></div>` : (d.join || {})[u] ? `<div class="crcl"><span class="sub">참여 중 · 담당을 기다려요</span><span class="crcd" data-crcd="${k.ms}">${cdT(k.ms)}</span></div>` : `<div class="crcl"><span class="sub">참여할 사람을 모으고 있어요</span><span class="lnk">참여하기</span></div>`;
      else { const K = keysOf().filter(x => ((d.asg || {})[x] || []).length), ok = K.filter(x => rcCell(d.asg, d.res, x, true).st === "ok").length, ex = rcEtc(d.res, keysOf()).length;
        st = `<div class="crcl"><span>확보 <b>${ok} / ${K.length}</b>칸${ex ? ` · 기타 ${ex}` : ""}</span>${mk && !(d.res || {})[u] && now < k.end && rcCell(d.asg, d.res, mk, true).st !== "ok" ? '<span class="lnk warn">결과를 알려 주세요</span>' : '<span class="sub">결과 보기</span>'}</div>` }
    } else if (R() && R().st === "ok") st = `<div class="crcl"><span class="sub">참여할 사람을 모으고 있어요</span><span class="lnk">참여하기</span></div>`;
    return `<div class="card tap crcard" data-a="crOpen"><div class="row"><b>${NM}</b><span class="sub" style="margin-left:auto">${c.rep ? "매주 " + X.DOW[c.dow ?? 5] : md(k.open)} ${esc(k.at)} 오픈 · ${md(k.play)} 코트</span></div>${st}</div>${S.screen === "clubHome" ? sheets() : ""}`;
  }
  // 설정 탭 줄
  // 운영진 새 기능 표시(1107-32): 설정을 한 번 열어 보기 전까지 NEW
  const seen = () => { try { return !!localStorage.getItem("cm_crnew") } catch (e) { return true } };
  const nd = () => staff() && !seen() && !on();   // 아래 탭 '설정' 점
  const ncSeen = () => { try { return !!localStorage.getItem("cm_crnc") } catch (e) { return true } };
  const newCard = () => nd() && !ncSeen() ? `<div class="card crnc"><span>✨ <b>새 기능 · ${NM}</b></span><button class="sm" data-a="crSetOpen">보러 가기</button><span class="crncx" data-a="crNcX" aria-label="닫기">✕</span></div>` : "";
  const setRow = () => staff() ? `<div class="sgr sgt" data-a="crSetOpen"><b>${NM}${seen() || on() ? "" : '<span class="crnew">NEW</span>'}</b><span class="sv">${on() ? "켜짐" : "꺼짐"}</span></div>` : ""

  // ---------- 결과(배정) 표
  function table(d, opened) {
    const c = cfg(), cs = c.courts || [], ss = (c.slots || []).slice().sort((a, b) => a[0] - b[0]), res = (d && d.res) || {}, asg = (d && d.asg) || {}, star = (d && d.star) || {};
    const etc = {}; rcEtc(res, keysOf()).forEach(x => { (etc[x.s + "-" + x.e] = etc[x.s + "-" + x.e] || []).push({ w: x.w, c: x.c }) });
    const nms = L => L.slice(0, 2).map(w => esc(nm(w, d))).join("<br>") + (L.length > 2 ? `<br>외 ${L.length - 2}` : "");
    const cell = k => { const x = rcCell(asg, res, k, opened), lab = { plan: nms(x.wait), none: "–", ok: "확보<br>" + nms(x.ok), no: "실패", wait: "대기" + (x.wait.length ? "<br>" + nms(x.wait) : "") }[x.st];
      return `<td class="crc ${x.st}${!opened && star[k] ? " st" : ""}" data-a="crCell" data-ck="${k}">${lab}</td>` };
    const K = keysOf().filter(x => (asg[x] || []).length), okN = K.filter(x => rcCell(asg, res, x, true).st === "ok").length, exN = Object.values(etc).reduce((n, a) => n + a.length, 0);
    return `${opened ? `<div class="crsum"><b>${okN} / ${K.length}</b><span class="sub">칸 확보${exN ? ` · 기타 ${exN}` : ""}</span></div>` : ""}<div class="crtw"><table class="crt"><tr><th class="crtm"></th>${cs.map(x => `<th>${esc(rcCn(x))}</th>`).join("")}${opened ? "<th>기타</th>" : ""}</tr>
${ss.map(([s, e]) => `<tr><td class="crtm">${sl(s, e)}</td>${cs.map(x => cell(rcKey(s, e, x))).join("")}${opened ? (etc[s + "-" + e] ? `<td class="crc ex">${etc[s + "-" + e].map(y => `${esc(rcCn(y.c))}<br>${esc(nm(y.w, d))}`).join("<br>")}</td>` : '<td class="crc none">–</td>') : ""}</tr>`).join("")}</table></div>
${opened ? `<div class="crlg"><span class="ok">확보</span><span class="no">실패</span><span class="wait">대기</span><span class="ex">기타 코트</span></div>` : `<div class="crlg"><span class="st">꼭 잡을 칸</span>${qm("crTbl")}</div>`}`;
  }

  // ---------- 화면
  const bk = a => `<button class="link bk" data-a="${a}"><span class="ar">←</span> 뒤로</button>`;
  function vRace() {
    const c = cfg(), adm = staff();
    if (!on()) return `<div class="cmp">${bk("crBack")}<h1>${NM}</h1><div class="card center" style="padding:24px"><b>아직 켜지 않았어요</b><div class="sub">${adm ? "설정에서 오픈 시각·코트·시간대를 정해 주세요." : "운영진이 설정하면 보여요."}</div>${adm ? '<button data-a="crSetOpen" style="margin-top:12px">설정하기</button>' : ""}</div></div>`;
    const k = cur(); load(); const d = rd(), u = me(), mk = d && myKey(d), now = Date.now(), opened = now >= k.ms, joined = !!(d && (d.join || {})[u]), edit = now < k.end, mr = d && (d.res || {})[u];
    // 내 담당: 한 줄(오픈 전 남은 시간 / 오픈 뒤 결과)
    const oc = mk && opened && !(mr && mr.r) ? rcCell(d.asg, d.res, mk, true) : null, by = oc && oc.st === "ok" ? oc.ok.filter(w => w !== u) : [];
    const rs = mr && mr.r === "ok" ? '<span class="ok">잡았어요</span>' : mr && mr.r === "no" ? '<span class="no">못 잡았어요</span>' : by.length ? `<span class="ok">${esc(by.map(w => nm(w, d)).join(", "))}님이 잡았어요</span>` : "";
    const mine = mk ? `<div class="card crme"><span class="sub">내 담당</span><b>${ks(mk)}</b><span class="crmr">${opened ? `${rs}${edit ? `<span class="lnk${mr || by.length ? "" : " warn"}" data-a="crRsOpen">${mr || by.length ? "바꾸기" : "결과 알리기"}</span>` : ""}` : `<span class="crcd" data-crcd="${k.ms}">${cdT(k.ms)}</span>${qm("crCd")}`}</span></div>` : "";
    const al = (c.al || [5, 1]).map(a => a + "분").join("·");
    const push = opened || !(joined || mk) ? "" : alOn() ? `<div class="crok"><span>✓ 알람 받는 중 · ${al} 전</span><span class="lnk" data-a="crAlT">끄기</span></div>`
      : `<div class="card crpush"><div class="row"><b>🔔 오픈 전에 알람을 보내드릴게요</b>${qm("crAl")}</div><button data-a="crAlT">알람 받기</button></div>`;
    const ask1 = `<div class="card crjn"><div class="sub" style="margin-bottom:8px">이번 코트 잡기에 함께할 수 있으면 눌러 주세요</div><button data-a="crJoin" data-cv="1" style="margin:0">참여할게요</button></div>`;
    const join = opened ? "" : joined ? `<div class="card crjn"><div class="row crrw"><span>${mk ? "참여 중" : "참여 중 · 담당을 기다려요"}</span><span class="lnk" data-a="crJoin" data-cv="0" style="margin-left:auto">참여 취소</span></div></div>` : mk ? "" : ask1;
    const etcBtn = opened && edit && joined && !mk ? `<button class="ghost" data-a="crRsOpen">다른 코트 잡았어요</button>` : "";
    const act = opened && d ? `<div class="crg2"><button class="ghost" data-a="crShare">결과 공유</button>${X.can("meeting") ? '<button class="ghost" data-a="crMtg">모임 만들기</button>' : X.can("notice") ? '<button class="ghost" data-a="crNotice">공지 올리기</button>' : ""}</div>` : "";
    return `<div class="cmp">${bk("crBack")}<h1>${NM} ${qm("crOpen")}</h1><div class="sub" style="margin:-4px 2px 12px">${c.rep ? "매주 " + X.DOW[c.dow ?? 5] : md(k.open)} ${esc(k.at)} 오픈 · ${md(k.play)} 코트</div>
${adm ? `<div class="crg2" style="margin:0 0 10px"><button class="ghost" data-a="crAsgOpen">담당 배정</button><button class="ghost" data-a="crSetOpen">설정</button></div>` : ""}${c.url ? `<div class="crul"><button class="ghost" data-a="crUrl">예약 사이트 열기</button><button class="ghost cpy" data-a="crUrlCp" aria-label="링크 복사"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg></button></div>` : ""}
${!d && R() && R().st === "load" ? '<div class="center" style="padding:30px"><div class="spin"></div></div>' : `${push}${mine}${join}${etcBtn}<h2>${opened ? "예약 결과" : "담당 배정"}</h2><div class="card crtc">${table(d, opened)}</div>${act}`}${sheets()}</div>`;
  }
  function vAsg() {
    const A = S.cra; if (!A) return `<div class="cmp">${bk("crAsgBack")}</div>`;
    const c = cfg(), cs = c.courts || [], ss = (c.slots || []).slice().sort((a, b) => a[0] - b[0]), pool = Object.keys(A.join), K = keysOf(), where = u => K.find(k => (A.asg[k] || []).includes(u)), sel = A.sel && K.includes(A.sel) ? A.sel : null;
    const nms = L => L.slice(0, 2).map(u => esc(A.join[u] || nm(u))).join("<br>") + (L.length > 2 ? `<br>외 ${L.length - 2}` : "");
    const cell = k => { const L = A.asg[k] || [], pn = (A.pin[k] || []).length;
      return `<td class="crc ${L.length ? "plan" : "none"}${A.star[k] ? " st" : ""}${sel === k ? " crsel" : ""}" data-a="crAc" data-ck="${k}">${A.star[k] ? "★ " : ""}${L.length ? nms(L) : "–"}${pn ? '<i class="crpn"></i>' : ""}</td>` };
    const tbl = `<div class="crtw"><table class="crt"><tr><th class="crtm"></th>${cs.map(x => `<th>${esc(rcCn(x))}</th>`).join("")}</tr>${ss.map(([s, e]) => `<tr><td class="crtm">${sl(s, e)}</td>${cs.map(x => cell(rcKey(s, e, x))).join("")}</tr>`).join("")}</table></div>`;
    const pnl = sel ? `<div class="card crpnl" id="crpn"><div class="row" style="margin-bottom:10px"><b>${ks(sel)}</b><span class="crtg${A.star[sel] ? " on" : ""}" data-a="crStar" data-ck="${sel}" style="margin-left:auto">★</span><span class="crtg${(A.pin[sel] || []).length ? " on" : ""}" data-a="crPinC">고정</span></div>
${pool.length ? `<div class="crgr">${pool.map(u => { const w = where(u); return `<span class="crch${w === sel ? " on" : w ? " free" : ""}${A.ace.includes(u) ? " ace" : ""}" data-a="crPkT" data-cu="${u}">${A.ace.includes(u) ? "★ " : ""}${esc(A.join[u])}</span>` }).join("")}</div>` : '<div class="sub">참여자가 없어요</div>'}</div>` : "";
    return `<div class="cmp crat">${bk("crAsgBack")}<h1>담당 배정 ${qm("crAsg")}</h1>
<div class="row" style="margin:-4px 2px 10px"><span class="sub">참여자 ${pool.length}명</span><span class="lnk" data-a="crPool" style="margin-left:auto">회원 추가</span></div>
<div class="crg3b"><button class="ghost" data-a="crAuto">자동 배분</button><button class="ghost" data-a="crAsP">★ 사람</button><button class="ghost" data-a="crShareAsg">공유</button></div>
<div class="card crtc">${tbl}</div>${pnl}<button data-a="crAsgSave">저장</button>${sheets()}</div>`;
  }
  function vSet() {
    const F = S.crf; if (!F) return `<div class="cmp">${bk("crSetBack")}</div>`;
    const o = rcOpenDay(F, new Date()) || ymd(new Date()), sec = (t, h, body) => `<div class="crsec"><div class="crlb">${t}${h ? qm(h) : ""}</div>${body}</div>`;
    const tg = (f, L) => `<div class="tgrid" style="grid-template-columns:repeat(${L.length},1fr)">${L.map(([v, t]) => `<span class="${String(F[f]) === String(v) ? "on" : ""}" data-a="crF" data-cf="${f}" data-cv="${v}">${t}</span>`).join("")}</div>`;
    const hs = (id, a, b, v) => `<select id="${id}">${Array.from({ length: b - a + 1 }, (_, i) => a + i).map(h => `<option value="${h}" ${h === v ? "selected" : ""}>${h}시</option>`).join("")}</select>`;
    return `<div class="cmp">${bk("crSetBack")}<h1>${NM} 설정</h1><div class="card">
${sec("사용", "", tg("on", [[1, "켜기"], [0, "끄기"]]))}
${sec("오픈 시각", "crOpenT", `${tg("rep", [[1, "매주"], [0, "한 번만"]])}<div class="crg2" style="margin-top:8px">${F.rep ? `<select id="crf_dow">${[...X.DOW].map((d, i) => `<option value="${i}" ${+F.dow === i ? "selected" : ""}>매주 ${d}</option>`).join("")}</select>` : `<input id="crf_od" type="date" value="${F.od ? ymdD(F.od) : ""}">`}<input id="crf_at" type="time" value="${esc(F.at)}"></div>`)}
${sec("예약할 날짜", "crPlay", `<select id="crf_plus">${Array.from({ length: 15 }, (_, n) => `<option value="${n}" ${+F.plus === n ? "selected" : ""}>${n ? `오픈 +${n}일` : "오픈 당일"} · ${md(addD(o, n))}</option>`).join("")}</select>`)}
${sec("코트", "crCourt", `<div class="row" style="gap:8px;margin-bottom:10px"><span class="sub">전체</span><input id="crf_tot" type="number" inputmode="numeric" min="1" max="30" value="${F.cn.length}" style="width:64px;margin:0"><span class="sub">면</span><span class="crsw" data-a="crSw">1,2,3 ↔ A,B,C</span></div><div class="crgr crcn">${F.cn.map(n => `<span class="crch${F.courts.includes(n) ? " on" : ""}" data-a="crCt" data-cv="${esc(n)}">${esc(rcCn(n))}</span>`).join("")}${F.cn.length < 30 ? '<span class="crch add" data-a="crCtAdd">+</span>' : ""}</div>`)}
${sec("시간대", "crSlot", `${F.rg.map(([s, e], i) => `<div class="crrg">${hs("crf_rs" + i, 5, 23, s)}<span class="sub">~</span>${hs("crf_re" + i, s + 1, 24, e)}${F.rg.length > 1 ? `<span class="lnk warn" data-a="crRgDel" data-cv="${i}">✕</span>` : ""}</div>`).join("")}
<div style="margin-top:10px">${tg("unit", [[1, "1시간"], [2, "2시간"]])}</div><div class="crgr" style="margin-top:10px">${rcSplit(F.rg, F.unit).map(([s, e]) => `<span class="crch as">${sl(s, e)}</span>`).join("")}</div>${F.rg.length < 4 ? '<div class="lnk crrga" data-a="crRgAdd">+ 시간대 추가</div>' : ""}`)}
${sec("알람", "crAl", `<div class="crgr">${[10, 5, 3, 1].map(a => `<span class="crch${F.al.includes(a) ? " on" : ""}" data-a="crAlP" data-cv="${a}">${a}분 전</span>`).join("")}</div>`)}
${sec("예약 사이트 링크", "", `<input id="crf_url" type="url" placeholder="https://" value="${esc(F.url || "")}" style="margin:0">`)}
</div><button data-a="crSetSave">저장</button>${sheets()}</div>`;
  }

  // ---------- 아래 창
  function sheets() {
    if (S.crRs) { const Rz = S.crRs, c = cfg(), d = rd(), mk = d && myKey(d), ss = (c.slots || []).slice().sort((a, b) => a[0] - b[0]);
      return `<div class="sh" data-a="crRsX"><div data-keep="1"><div class="row" style="margin-bottom:6px"><h3 style="margin:0">${mk ? kl(mk) + " 결과는?" : "다른 코트 알리기"}</h3><button class="link" data-a="crRsX" style="margin-left:auto">닫기</button></div>
${mk ? `<div class="sub" style="margin-bottom:8px">같은 칸 담당 ${((d.asg || {})[mk] || []).length}명</div><div class="crop${Rz.r === "ok" ? " ok" : ""}" data-a="crRsR" data-cv="ok">잡았어요</div><div class="crop${Rz.r === "no" ? " no" : ""}" data-a="crRsR" data-cv="no">못 잡았어요</div>` : ""}
<div class="crlb" style="margin-top:14px">다른 코트도 잡았어요${qm("crEtc")}</div>${Rz.x.map((x, i) => `<div class="row crxr"><span>${sl(x.s, x.e)}시 · ${esc(rcCn(x.c))} 코트</span><span class="lnk warn" data-a="crXDel" data-cv="${i}" style="margin-left:auto">빼기</span></div>`).join("")}
<div class="crg3"><select id="crx_s">${ss.map(([s, e]) => `<option value="${s}-${e}">${sl(s, e)}시</option>`).join("")}</select><select id="crx_c">${c.cn.map(n => `<option value="${esc(n)}">${esc(rcCn(n))}</option>`).join("")}</select><button class="sm ghost" data-a="crXAdd" style="margin:0">추가</button></div>
<button data-a="crRsSave" style="margin-top:14px">저장</button></div></div>` }
    const A = S.cra;
    if (S.crAs && A) { const pool = Object.keys(A.join);
      return `<div class="sh" data-a="crAsX"><div data-keep="1"><div class="row"><h3 style="margin:0">★ 사람 ${qm("crAce")}</h3><button class="link" data-a="crAsX" style="margin-left:auto">닫기</button></div>
${pool.length ? `<div class="crgr" style="margin-top:12px">${pool.map(u => `<span class="crch${A.ace.includes(u) ? " on" : ""}" data-a="crAce" data-cu="${u}">${A.ace.includes(u) ? "★ " : ""}${esc(A.join[u])}</span>`).join("")}</div>` : '<div class="sub" style="margin-top:10px">참여자가 없어요</div>'}</div></div>` }
    if (S.crNm && S.crf) {
      return `<div class="sh" data-a="crNmX"><div data-keep="1"><div class="row"><h3 style="margin:0">코트 이름</h3><button class="link" data-a="crNmX" style="margin-left:auto">닫기</button></div>
<input id="crn_v" maxlength="8" value="${esc(S.crNm.n)}" style="margin:12px 0"><div class="crg3b"><button class="ghost warn" data-a="crNmDel">삭제</button><button class="ghost" data-a="crNmX">취소</button><button data-a="crNmOk">확인</button></div></div></div>` }
    if (S.crPl && A) { const M = (S.mem || []).filter(m => m.uid);
      return `<div class="sh" data-a="crPlX"><div data-keep="1"><div class="row"><h3 style="margin:0">참여자 추가</h3><button class="link" data-a="crPlX" style="margin-left:auto">닫기</button></div><div class="sub" style="margin:4px 0 10px">앱에 가입한 회원만 넣을 수 있어요</div>
<div class="crgr">${M.map(m => `<span class="crch${A.join[m.uid] ? " on" : ""}" data-a="crPlT" data-cu="${m.uid}">${esc(m.displayName)}</span>`).join("")}</div></div></div>` }
    return "";
  }
  function shut() { if (S.crRs) { const k = cur(); S.crRsX = { ...(S.crRsX || {}), [k ? k.id : "x"]: 1 }; S.crRs = null } else if (S.crNm) S.crNm = null; else if (S.crAs) S.crAs = null; else if (S.crPl) S.crPl = null; else return false; rr(); return true }
  function openRs() { const d = rd(), m = d && (d.res || {})[me()]; S.crRs = { r: m && m.r || "", x: ((m && m.x) || []).map(x => ({ ...x })) } }

  // ---------- 설정 초안
  function syncF() {
    const F = S.crf; if (!F) return; const v = id => { const e = document.getElementById(id); return e ? e.value : null };
    if (v("crf_dow") != null) F.dow = +v("crf_dow"); if (v("crf_at")) F.at = v("crf_at"); if (v("crf_od") != null) F.od = String(v("crf_od")).replace(/-/g, "");
    if (v("crf_plus") != null) F.plus = +v("crf_plus"); if (v("crf_url") != null) F.url = String(v("crf_url")).trim().slice(0, 300);
    if (v("crf_tot") != null) { const t = Math.max(1, Math.min(30, parseInt(v("crf_tot")) || 1)); if (t !== F.cn.length) { F.cn = rcGrow(F.cn, t); F.oid = F.cn.map((_, i) => i < F.oid.length ? F.oid[i] : null); F.courts = F.courts.filter(n => F.cn.includes(n)) } }
    F.rg.forEach((x, i) => { const a = v("crf_rs" + i), b = v("crf_re" + i); if (a != null) x[0] = +a; if (b != null) x[1] = +b; if (x[1] <= x[0]) x[1] = Math.min(24, x[0] + 1) });
  }
  // 코트 칩 꾹 누르기 → 이름 바꾸기
  let lpT = null, lpAt = 0, lpXY = null; const lpOff = () => { clearTimeout(lpT); lpT = null };
  document.addEventListener("pointerdown", e => { const t = e.target.closest && e.target.closest("#app [data-a=crCt]"); if (!t || S.screen !== "raceSet") return; lpXY = [e.clientX, e.clientY]; lpOff();
    lpT = setTimeout(() => { lpT = null; lpAt = Date.now(); try { navigator.vibrate && navigator.vibrate(12) } catch (x) { } syncF(); S.crNm = { n: t.dataset.cv }; rr(); setTimeout(() => { const i = document.getElementById("crn_v"); if (i) i.select() }, 50) }, 500) });
  ["pointerup", "pointercancel", "scroll"].forEach(ev => addEventListener(ev, lpOff, true));
  document.addEventListener("pointermove", e => { if (lpT && lpXY && Math.hypot(e.clientX - lpXY[0], e.clientY - lpXY[1]) > 8) lpOff() });
  document.addEventListener("click", e => { if (lpAt && Date.now() - lpAt < 900 && S.screen === "raceSet") { lpAt = 0; e.stopPropagation(); e.preventDefault() } }, true);
  document.addEventListener("contextmenu", e => { if (S.screen === "raceSet" && e.target.closest && e.target.closest("#app [data-a=crCt]")) e.preventDefault() });
  document.addEventListener("change", e => { if (S.screen === "raceSet" && e.target && /^crf_/.test(e.target.id || "")) { syncF(); rr() } });

  // ---------- 1초마다: 남은 시간, 실시간 연결, 알람, 결과 창
  setInterval(() => {
    document.querySelectorAll("[data-crcd]").forEach(el => { const t = cdT(+el.dataset.crcd); if (el.textContent !== t) el.textContent = t });
    if (!S.user || !S.cur || !on()) { subOff(); return }
    const k = cur(); if (!k) return; const now = Date.now(), r = R(), d = rd();
    const near = now > k.ms - 15 * 60000 && now < k.ms + 60 * 60000;
    if (r && r.rid === k.id && (SCR.includes(S.screen) || (near && S.screen === "clubHome"))) subOn(); else subOff();
    alarmTick(k, d, now);
    if (!S.crPt && alOn() && window.Notification && Notification.permission === "granted") { S.crPt = 1; X.pushReg(false) }
    if (r && r.rid === k.id && !r.opd && now >= k.ms) { r.opd = 1; reRender() }
    if (d && now >= k.ms + 60000 && now < k.end && myKey(d) && !(d.res || {})[me()] && !S.crRs && !(S.crRsX || {})[k.id] && ["clubHome", "race"].includes(S.screen) && !document.querySelector("#app .sh") && !S.pv) { openRs(); rr() }
  }, 500);

  // ---------- 동작
  const CA = {
    crOpen() { go("race"); load(true) },
    crBack() { subOff(); X.toClub() },
    async crJoin(el) {
      const k = cur(), u = me(), y = el.dataset.cv === "1"; if (!k || S.pv) return y ? X.pvHold() : null;
      try { if (y && !rd()) { await ensure({ join: { [u]: String(S.profile.name || "").slice(0, 20) } }) }
        else await X.rdUpd(k.id, { ["join." + u]: y ? String(S.profile.name || "").slice(0, 20) : X.del(), updatedAt: X.ts() });
        await load(true); if (!y || alOn()) toast(y ? "참여했어요" : "참여를 취소했어요") } catch (e) { return pop("저장하지 못했어요. 잠시 뒤 다시 해 주세요.") }
      if (y && !alOn() && await ask("참여했어요! 담당 시간이 되면 알람을 보내드릴까요?", "알람 받기", "나중에")) CA.crAlT();
    },
    // 안드로이드 앱(플레이 앱·홈 화면 앱)에서는 크롬 본 앱으로 열기 → 크롬에 저장된 로그인·비밀번호 자동 입력이 그대로(1107-31). 크롬이 없으면 기본 브라우저
    crUrl() {
      const r = (cfg() || {}).url; if (!r) return; const u = /^https?:\/\//i.test(r) ? r : "https://" + r;
      let app = false; try { app = matchMedia("(display-mode: standalone)").matches || /^android-app:/.test(document.referrer) } catch (e) { }
      if (/Android/i.test(navigator.userAgent) && app) { const m = u.match(/^(https?):\/\/(.*)$/i); location.href = `intent://${m[2]}#Intent;scheme=${m[1].toLowerCase()};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(u)};end`; return }
      window.open(u, "_blank");
    },
    async crUrlCp() {
      const r = (cfg() || {}).url; if (!r) return; const u = /^https?:\/\//i.test(r) ? r : "https://" + r;
      try { await navigator.clipboard.writeText(u) } catch (e) { const t = document.createElement("textarea"); t.value = u; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); try { document.execCommand("copy") } catch (x) { } t.remove() }
      toast("링크를 복사했어요");
    },
    async crAlT() {
      if (alOn()) { if (!await ask("알람을 끌까요?\n\n이 폰으로 오는 코트 잡기 알림이 멈춰요.", "끄기", "취소")) return; try { localStorage.setItem(alKey(), "0") } catch (e) { } await X.pushOff(); rr(); return }
      try { localStorage.setItem(alKey(), "1") } catch (e) { }
      const r = await X.pushReg(true); rr();
      if (r === "ok") toast("알람을 켰어요. 앱을 닫아도 알림이 와요");
      else pop(r === "denied" ? "폰에서 알림이 꺼져 있어 알람을 보낼 수 없어요.\n\n폰 설정 › 앱 › Court Manager › 알림을 켠 뒤 다시 눌러 주세요." : "이 폰에서는 앱 화면이 켜져 있을 때만 진동·소리로 알려 드려요.");
    },
    crCell(el) {
      const d = rd(), k = el.dataset.ck; if (!d || !k) return; const A = (d.asg || {})[k] || [], R0 = d.res || {}, opened = Date.now() >= cur().ms;
      const lines = A.map(w => `${nm(w, d)} · ${!opened ? "담당" : R0[w] && R0[w].k === k ? (R0[w].r === "ok" ? "잡았어요" : R0[w].r === "no" ? "못 잡았어요" : "응답 전") : "응답 전"}`);
      Object.entries(R0).forEach(([w, v]) => { if (!v || A.includes(w)) return; if (v.k === k && v.r === "ok") lines.push(`${nm(w, d)} · 잡았어요`); else if ((v.x || []).some(y => rcKey(y.s, y.e, y.c) === k)) lines.push(`${nm(w, d)} · 잡았어요 (다른 칸 담당)`) });
      A.forEach((w, i) => { if (opened && !(R0[w] && R0[w].k === k) && rcCell(d.asg, R0, k, true).st === "ok") lines[i] = `${nm(w, d)} · 응답 전 (다른 사람이 잡음)` });
      pop(`${kl(k)}${(d.star || {})[k] ? " · 꼭 잡을 칸" : ""}\n\n${lines.length ? lines.join("\n") : "담당이 없어요"}`);
    },
    crRsOpen() { openRs(); rr() },
    crRsX() { shut() },
    crRsR(el) { S.crRs.r = S.crRs.r === el.dataset.cv ? "" : el.dataset.cv; rr() },
    crXAdd() {
      const s = (document.getElementById("crx_s") || {}).value, c = String((document.getElementById("crx_c") || {}).value || ""); if (!s || !c) return;
      const [a, b] = s.split("-").map(Number), mk = myKey(rd()); if (mk && rcKey(a, b, c) === mk) return pop("내 담당 칸이에요. 위에서 '잡았어요'를 눌러 주세요.");
      if (S.crRs.x.some(x => x.s === a && x.e === b && String(x.c) === c)) return; S.crRs.x.push({ s: a, e: b, c }); rr();
    },
    crXDel(el) { S.crRs.x.splice(+el.dataset.cv, 1); rr() },
    async crRsSave() {
      const k = cur(), d = rd(), mk = myKey(d), Rz = S.crRs; if (!k || !d) return; if (S.pv) return X.pvHold();
      if (mk && !Rz.r && !Rz.x.length) return pop("잡았는지 골라 주세요.");
      const v = { r: mk ? Rz.r : "", k: mk || "", x: Rz.x.slice(0, 10), at: Date.now() };
      try { await X.rdUpd(k.id, { ["res." + me()]: v, updatedAt: X.ts() }); d.res = { ...(d.res || {}), [me()]: v }; S.crRs = null; S.crRsX = { ...(S.crRsX || {}), [k.id]: 1 }; rr(); toast("결과를 알렸어요") } catch (e) { pop("저장하지 못했어요. 잠시 뒤 다시 해 주세요.") }
    },
    async crShare() {
      const d = rd(), k = cur(), c = cfg(); if (!d) return; const cs = c.courts || [], ss = (c.slots || []).slice().sort((a, b) => a[0] - b[0]), L = [];
      ss.forEach(([s, e]) => cs.forEach(x => { const kk = rcKey(s, e, x), z = rcCell(d.asg, d.res, kk, true); if (z.st === "none") return; L.push(`${sl(s, e)}시 ${rcCn(x)} · ${{ ok: "확보 " + z.ok.map(w => nm(w, d)).join(", "), no: "실패", wait: "응답 전" }[z.st]}`) }));
      rcEtc(d.res, keysOf()).forEach(y => L.push(`${sl(y.s, y.e)}시 ${rcCn(y.c)} · 확보 ${nm(y.w, d)} (기타)`));
      share(`[${S.cur.name}] ${md(k.play)} 코트 예약 결과\n${L.join("\n")}`);
    },
    crMtg() {
      const d = rd(), k = cur(); if (!d) return; const got = [];
      keysOf().forEach(kk => { if (rcCell(d.asg, d.res, kk, true).st === "ok") got.push(pk(kk)) }); rcEtc(d.res, keysOf()).forEach(y => got.push(y));
      if (!got.length) return pop("확보한 코트가 아직 없어요.");
      X.newMeeting({ date: ymdD(k.play), start: hh(Math.min(...got.map(g => g.s))) + ":00", end: hh(Math.max(...got.map(g => g.e))) + ":00", courts: new Set(got.map(g => g.c)).size, memo: got.map(g => `${rcCn(g.c)} ${sl(g.s, g.e)}시`).join(", ") });
    },
    async crNotice() {
      const d = rd(), k = cur(); if (!d) return; const got = [];
      keysOf().forEach(kk => { if (rcCell(d.asg, d.res, kk, true).st === "ok") got.push(pk(kk)) }); rcEtc(d.res, keysOf()).forEach(y => got.push(y));
      if (!got.length) return pop("확보한 코트가 아직 없어요.");
      const t = `${md(k.play)} 코트 확보: ${got.map(g => `${rcCn(g.c)} ${sl(g.s, g.e)}시`).join(", ")}`;
      if (!await ask(`공지 맨 위에 올릴까요?\n\n${t}`, "올리기", "취소")) return; await X.noticeSave(t);
    },
    // 담당 배정
    async crAsgOpen() {
      if (!staff()) return; const k = cur(); if (!k) return;
      try { if (!rd()) { await load(true); if (!rd()) await ensure() } } catch (e) { return pop("코트 잡기를 만들지 못했어요. 잠시 뒤 다시 해 주세요.") }
      const d = rd() || {}, c = cfg(), K = keysOf(), cl = o => Object.fromEntries(Object.entries(o || {}).filter(([kk]) => K.includes(kk)).map(([kk, v]) => [kk, [...v]]));
      S.cra = { asg: cl(d.asg), pin: cl(d.pin), star: { ...((d.star && Object.keys(d.star).length ? d.star : c.star) || {}) }, ace: [...(c.ace || [])], join: { ...(d.join || {}) }, sel: null, dirty: 0 };
      go("raceAsg");
    },
    async crAsgBack() { if (S.cra && S.cra.dirty && !await ask("저장하지 않고 나갈까요?", "나가기", "계속 편집")) return; S.cra = null; S.crAs = S.crPl = null; go("race") },
    crAce(el) { const A = S.cra, u = el.dataset.cu; A.ace = A.ace.includes(u) ? A.ace.filter(x => x !== u) : [...A.ace, u]; A.dirty = 1; rr() },
    crStar(el) { const A = S.cra, k = el.dataset.ck; if (A.star[k]) delete A.star[k]; else A.star[k] = 1; A.dirty = 1; rr() },
    crAc(el) { const A = S.cra, k = el.dataset.ck; A.sel = A.sel === k ? null : k; rr(); if (A.sel) X.showIn("#crpn") },
    crPkT(el) {
      const A = S.cra, k = A.sel, u = el.dataset.cu; if (!k) return; const inK = (A.asg[k] || []).includes(u), pn = (A.pin[k] || []).length > 0;
      Object.keys(A.asg).forEach(x => { A.asg[x] = A.asg[x].filter(y => y !== u) }); Object.keys(A.pin).forEach(x => { A.pin[x] = A.pin[x].filter(y => y !== u) });
      if (!inK) (A.asg[k] = A.asg[k] || []).push(u); if (pn) A.pin[k] = [...(A.asg[k] || [])]; A.dirty = 1; rr();
    },
    crPinC() { const A = S.cra, k = A.sel; if (!k) return; if ((A.pin[k] || []).length) A.pin[k] = []; else { if (!(A.asg[k] || []).length) return toast("먼저 사람을 넣어 주세요"); A.pin[k] = [...A.asg[k]] } A.dirty = 1; rr() },
    crAsP() { S.crAs = 1; rr() },
    crAsX() { shut() },
    crPool() { S.crPl = 1; rr() },
    crPlX() { shut() },
    crPlT(el) {
      const A = S.cra, u = el.dataset.cu, m = (S.mem || []).find(x => x.uid === u); if (!m) return;
      if (A.join[u]) { delete A.join[u]; Object.keys(A.asg).forEach(x => { A.asg[x] = A.asg[x].filter(y => y !== u) }); Object.keys(A.pin).forEach(x => { A.pin[x] = A.pin[x].filter(y => y !== u) }); A.ace = A.ace.filter(x => x !== u) }
      else A.join[u] = String(m.displayName || "").slice(0, 20); A.dirty = 1; rr();
    },
    async crAuto() {
      const A = S.cra, K = keysOf(), pool = Object.keys(A.join); if (!pool.length) return pop("참여자가 없어요. 회원 추가로 넣어 주세요.");
      if (K.some(k => (A.asg[k] || []).some(u => !(A.pin[k] || []).includes(u))) && !await ask("고정하지 않은 담당은 다시 나눠요. 진행할까요?", "자동 배분", "취소")) return;
      A.asg = rcAuto(K, K.filter(k => A.star[k]), pool, A.ace, A.pin); A.dirty = 1; rr(); toast("나눴어요. 확인하고 저장해 주세요");
    },
    async crAsgSave() {
      const A = S.cra, k = cur(), K = keysOf(); if (!k) return; if (S.pv) return X.pvHold();
      const asg = Object.fromEntries(K.filter(x => (A.asg[x] || []).length).map(x => [x, A.asg[x]])), pin = Object.fromEntries(K.filter(x => (A.pin[x] || []).length).map(x => [x, A.pin[x]])), star = Object.fromEntries(K.filter(x => A.star[x]).map(x => [x, 1]));
      try { await X.rdUpd(k.id, { asg, pin, star, join: A.join, updatedAt: X.ts() });
        await saveCfg({ ...cfg(), ace: A.ace.slice(0, 60), star });
        A.dirty = 0; await load(true); toast("저장했어요");
      } catch (e) { pop("저장하지 못했어요. 잠시 뒤 다시 해 주세요.") }
    },
    crShareAsg() {
      const A = S.cra, k = cur(), K = keysOf().filter(x => (A.asg[x] || []).length); if (!K.length) return pop("배정된 칸이 없어요.");
      share(`[${S.cur.name}] ${NM} 담당 (${md(k.open)} ${k.at} 오픈 · ${md(k.play)} 코트)\n${K.map(x => `${kl(x)}: ${A.asg[x].map(u => A.join[u] || nm(u)).join(", ")}`).join("\n")}\n\n앱에서 '알람 받기'를 눌러 두세요`);
    },
    // 설정
    crSetOpen() {
      if (!staff()) return; const c = cfg() || {}; try { localStorage.setItem("cm_crnew", "1") } catch (e) { }
      S.crf = { on: c.on === undefined ? 1 : c.on ? 1 : 0, rep: c.rep === undefined ? 1 : c.rep ? 1 : 0, dow: c.dow ?? 5, od: c.od || "", at: c.at || "09:00", plus: c.plus ?? 7, cn: [...(c.cn || rcGrow([], 8))], courts: [...(c.courts || [])], unit: c.unit || 1, rg: (c.rg && c.rg.length ? c.rg : rcMerge(c.slots || [])).map(x => [x[0], x[1]]), al: [...(c.al || [5, 1])], url: c.url || "" };
      if (!S.crf.rg.length) S.crf.rg = [[10, 12]]; S.crf.oid = [...S.crf.cn];   // oid: 코트마다 원래 이름(새로 넣은 코트는 null) → 저장 때 이번 회차 담당 칸 이름도 같이 바꿈
      go("raceSet");
    },
    crNcX() { try { localStorage.setItem("cm_crnc", "1") } catch (e) { } rr() },
    crSetBack() { S.crf = null; S.crNm = null; if (cfg()) go("race"); else X.toClub() },
    crF(el) { syncF(); const F = S.crf; F[el.dataset.cf] = +el.dataset.cv; rr() },
    crCt(el) { syncF(); const F = S.crf, n = el.dataset.cv; F.courts = F.courts.includes(n) ? F.courts.filter(x => x !== n) : F.cn.filter(x => x === n || F.courts.includes(x)); rr() },
    crCtAdd() { syncF(); const F = S.crf; if (F.cn.length >= 30) return; F.cn = rcGrow(F.cn, F.cn.length + 1); F.oid.push(null); rr() },
    crSw() { syncF(); const F = S.crf, r = rcSwap(F.cn); if (r.names.every((x, i) => x === F.cn[i])) return toast("바꿀 수 있는 이름이 없어요"); F.cn = r.names; F.courts = F.courts.map(x => r.map[x] || x); rr() },
    crNmX() { shut() },
    crNmOk() {
      const F = S.crf, o = S.crNm.n, v = String((document.getElementById("crn_v") || {}).value || "").trim().toUpperCase();
      if (!v) return pop("이름을 넣어 주세요."); if (/[_.\/#$\[\]~*\s]/.test(v)) return pop("띄어쓰기와 _ . / # 같은 기호는 쓸 수 없어요."); if (v !== o && F.cn.includes(v)) return pop("이미 있는 이름이에요.");
      F.cn = F.cn.map(x => x === o ? v : x); F.courts = F.courts.map(x => x === o ? v : x); S.crNm = null; rr();
    },
    crNmDel() { const F = S.crf, o = S.crNm.n; if (F.cn.length <= 1) return pop("코트가 하나는 있어야 해요."); const i = F.cn.indexOf(o); F.cn.splice(i, 1); F.oid.splice(i, 1); F.courts = F.courts.filter(x => x !== o); S.crNm = null; rr() },
    crRgAdd() { syncF(); const F = S.crf, l = Math.max(...F.rg.map(x => x[1])), s = l < 24 ? l : 18; F.rg.push([s, Math.min(24, s + 2)]); rr() },
    crRgDel(el) { syncF(); const F = S.crf; F.rg.splice(+el.dataset.cv, 1); rr() },
    crAlP(el) { syncF(); const F = S.crf, a = +el.dataset.cv; F.al = F.al.includes(a) ? F.al.filter(x => x !== a) : [...F.al, a].sort((x, y) => y - x); rr() },
    async crSetSave() {
      syncF(); const F = S.crf; if (S.pv) return X.pvHold();
      if (F.on) { if (!F.rep && !/^\d{8}$/.test(F.od)) return pop("오픈 날짜를 골라 주세요."); if (!/^\d{1,2}:\d{2}$/.test(F.at)) return pop("오픈 시각을 넣어 주세요.");
        if (!F.courts.length) return pop("노릴 코트를 하나 이상 골라 주세요."); if (!rcSplit(F.rg, F.unit).length) return pop("시간대를 하나 이상 만들어 주세요."); if (!F.al.length) return pop("알람 시점을 하나 이상 골라 주세요.") }
      const old = cfg() || {}, c = { on: F.on ? 1 : 0, rep: F.rep ? 1 : 0, dow: F.dow, od: F.rep ? "" : F.od, at: F.at, plus: F.plus, tot: F.cn.length, cn: F.cn, courts: F.cn.filter(x => F.courts.includes(x)), unit: F.unit, rg: F.rg.map(x => [x[0], x[1]]), slots: rcSplit(F.rg, F.unit), al: F.al, url: F.url, ace: old.ace || [], star: old.star || {} };
      // 코트 이름이 바뀌었으면 칸 이름(시간_코트)도 바꾸기
      const ren = {}; F.oid.forEach((o, i) => { if (o != null && o !== F.cn[i]) ren[o] = F.cn[i] });
      const rk = m => Object.fromEntries(Object.entries(m || {}).map(([kk, v]) => { const p = pk(kk); return [ren[p.c] != null ? rcKey(p.s, p.e, ren[p.c]) : kk, v] }));
      if (Object.keys(ren).length) c.star = rk(c.star);
      try { await saveCfg(c); const k = cur(), d = rd(), up = {}; if (k && d && (d.ms !== k.ms || d.at !== k.at)) Object.assign(up, { ms: k.ms, at: k.at, play: k.play });
        if (k && d && Object.keys(ren).length) Object.assign(up, { asg: rk(d.asg), pin: rk(d.pin), star: rk(d.star) });
        if (Object.keys(up).length) { await X.rdUpd(k.id, up).catch(() => { }); Object.assign(d, up) } S.crf = null; toast("저장했어요"); go("race"); load(true) } catch (e) { pop("저장하지 못했어요. 권한이 있는지 확인해 주세요.") }
    },
  };
  const CV = { race: () => vRace(), raceAsg: () => vAsg(), raceSet: () => vSet() };
  const CB = { race: () => CA.crBack(), raceAsg: () => CA.crAsgBack(), raceSet: () => CA.crSetBack() };
  // 알림을 눌러 들어오면 그 클럽의 코트 잡기 화면으로
  function deep() {
    let c = ""; try { c = sessionStorage.getItem("cm_go_race") || "" } catch (e) { } if (!c || !S.user || !S.clubsReady) return;
    const club = (S.clubs || []).find(x => x.id === c); if (!club) return; try { sessionStorage.removeItem("cm_go_race") } catch (e) { }
    if (!S.cur || S.cur.id !== c) X.openClub(c); go("race"); load(true);
  }
  return { V: CV, A: CA, BACK: CB, card, setRow, shut, deep, nd, newCard };
}
