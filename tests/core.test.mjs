// Court Manager 핵심 계산 자동 테스트
// 실행: node tests/core.test.mjs   (저장소 루트에서)
import * as C from "../core.js";

let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) pass++; else { fail++; console.log(`✗ ${name}\n   기대: ${w}\n   실제: ${g}`); }
};

// ---------- 날짜
eq("ymd", C.ymd(new Date(2026, 9, 4)), "20261004");
eq("ymdD", C.ymdD("20261004"), "2026-10-04");
eq("dayDiff 3일", C.dayDiff("20260930", "20261003"), 3);
eq("xDate 표준", C.xDate("2026-09-20"), { d: "20260920", ny: 0 });
eq("xDate 점", C.xDate("2026.9.2"), { d: "20260902", ny: 0 });
eq("xDate 두 자리 연도", C.xDate("26/9/20"), { d: "20260920", ny: 0 });
eq("xDate 한글", C.xDate("2026년 9월 20일"), { d: "20260920", ny: 0 });
eq("xDate 연도 없음", C.xDate("9/22").ny, 1);
eq("xDate 엑셀 일련번호", C.xDate("46285"), { d: "20260920", ny: 0 });
eq("xDate 잘못된 달", C.xDate("2026-13-01"), null);
eq("xDate 글자", C.xDate("어제"), null);

// ---------- 대회 단계 표기
for (const [raw, want] of [["F", "결승"], ["final", "결승"], ["SF", "4강"], ["준결승", "4강"], ["QF", "8강"], ["R16", "16강"], ["32강", "32강"], ["예선1", "예선 1"], ["Q2", "예선 2"], ["64강", "64강"], ["128강", "128강"], ["결승전", "결승"], ["4강전", "4강"], ["준결승전", "4강"]])
  eq(`xStage ${raw}`, C.xStage(raw), want);

// ---------- 엑셀 열 인식 (새 양식 · 앱 내보내기 · 예전 양식)
const cols = h => C.detectCols(h);
eq("열 인식: 앱 내보내기 양식",
  cols(["날짜", "경기 유형", "클럽/대회명", "모임 종류/레벨", "코트면", "경기형태", "당일 경기차수", "내 포지션", "파트너", "상대 포", "상대 백", "상대 기타1", "상대 기타2", "스코어", "승패", "메모", "출처"]),
  ["date", "cat", "label", "kind", "court", "mtype", "order", "pos", "partner", "opf", "opb", "opp", "opp", "score", "res", "note", ""]);
eq("열 인식: 예전 양식(구분)",
  cols(["날짜", "구분", "클럽/대회명", "모임 유형/대회 등급", "코트면", "경기형태", "당일 경기차수", "내 포지션", "파트너", "상대 포", "상대 백", "스코어", "승패", "메모"]),
  ["date", "cat", "label", "kind", "court", "mtype", "order", "pos", "partner", "opf", "opb", "score", "res", "note"]);
eq("열 인식: 점수 두 칸", cols(["일자", "상대1", "상대2", "내 점수", "상대 점수"]), ["date", "o1", "o2", "sa", "sb"]);
eq("열 인식: 새 공통 양식", cols(C.XHDR), ["date", "cat", "label", "kind", "court", "mtype", "order", "pos", "partner", "pg", "o1", "o1p", "o1g", "o2", "o2p", "o2g", "score", "res", "note", ""]);
eq("열 인식: 저장된 내 양식이 우선", C.detectCols(["비고"], { "비고": "extra" }), ["extra"]);
eq("제목 줄 찾기(위에 제목 행)", C.findHeader([["2026 내 기록"], [], ["날짜", "파트너", "상대", "스코어"], ["2026-09-01", "a", "b", "6-4"]]), 2);

// ---------- 값 인식
for (const [d, raw, want] of [["cat", "클럽", "club"], ["cat", "교류전", "friendly"], ["court", "앙투카", "clay"], ["court", "인조잔디", "turf"], ["mtype", "혼합복식", "mixed"], ["mtype", "여복", "womens"], ["pos", "듀스", "fore"], ["pos", "백", "back"], ["res", "W", "w"], ["res", "패", "l"], ["court", "모름", undefined]])
  eq(`값 인식 ${d}:${raw}`, C.xvalDef(d, raw), want);

for (const [raw, want] of [["남", "m"], ["여자", "f"], ["M", "m"], ["female", "f"], ["모름", undefined]]) eq(`성별 인식 ${raw}`, C.xvalDef("g", raw), want);

// ---------- 월례대회 자동 규칙
const club = { monthly: { on: true, week: 5, dow: 6 } }; // 매월 마지막 주 토요일
eq("월례: 2026-10-31(마지막 토)", C.isMonthly(club, "20261031"), true);
eq("월례: 2026-10-24(넷째 토)", C.isMonthly(club, "20261024"), false);
eq("월례: 2026-10-30(금)", C.isMonthly(club, "20261030"), false);
const club2 = { monthly: { on: true, week: 2, dow: 0 }, mdays: { "20261011": false, "20261018": true } }; // 둘째 일요일
eq("월례: 둘째 일요일 규칙", C.isMonthly({ monthly: club2.monthly }, "20261011"), true);
eq("월례: 날짜 지정 해제가 규칙보다 우선", C.isMonthly(club2, "20261011"), false);
eq("월례: 날짜 지정이 규칙보다 우선", C.isMonthly(club2, "20261018"), true);
eq("월례: 사용 안 함", C.isMonthly({ monthly: { on: false, week: 2, dow: 0 } }, "20261011"), false);
eq("월례: 수동만(규칙 없음)", C.isMonthly({ monthly: { on: true, week: 0, dow: 0 } }, "20261011"), false);

// ---------- 정기 일정 방식
const D = (y, m, d) => new Date(y, m - 1, d);
eq("매주: 토요일", C.isRegDay({ regularDays: [6] }, D(2026, 10, 10)), true);
eq("매주: 일요일 아님", C.isRegDay({ regularDays: [6] }, D(2026, 10, 11)), false);
eq("매월: 둘째 토요일", C.isRegDay({ schedType: "monthly", schedM: { week: 2, dow: 6 } }, D(2026, 10, 10)), true);
eq("매월: 첫째 토요일은 아님", C.isRegDay({ schedType: "monthly", schedM: { week: 2, dow: 6 } }, D(2026, 10, 3)), false);
eq("매월: 마지막 일요일", C.isRegDay({ schedType: "monthly", schedM: { week: 5, dow: 0 } }, D(2026, 10, 25)), true);
eq("매월 여러 주: 1·3주 수요일 - 첫째", C.isRegDay({ schedType: "monthly", schedM: { week: 1, weeks: [1, 3], dow: 3 } }, D(2026, 10, 7)), true);
eq("매월 여러 주: 1·3주 수요일 - 셋째", C.isRegDay({ schedType: "monthly", schedM: { week: 1, weeks: [1, 3], dow: 3 } }, D(2026, 10, 21)), true);
eq("매월 여러 주: 1·3주 수요일 - 둘째는 아님", C.isRegDay({ schedType: "monthly", schedM: { week: 1, weeks: [1, 3], dow: 3 } }, D(2026, 10, 14)), false);
eq("매월 여러 주: 예전 week만", C.mWeeks({ week: 2 }), [2]);
eq("매월 여러 주: 정렬·중복 제거", C.mWeeks({ weeks: [3, 1, 3, 9] }), [1, 3]);
eq("매월 여러 주: 요약", C.mWeeksLab({ weeks: [1, 3], dow: 3 }), "매월 첫째·셋째 주 수요일");
eq("일정 설정됨: 매월 여러 주", C.schedSet({ schedType: "monthly", schedM: { week: 0, weeks: [1, 3] } }), true);
eq("비정기: 요일이 있어도 정기 날 아님", C.isRegDay({ schedType: "none", regularDays: [6] }, D(2026, 10, 10)), false);
eq("일정 설정됨: 비정기", C.schedSet({ schedType: "none" }), true);
eq("일정 설정 안 됨: 매주 요일 없음", C.schedSet({ regularDays: [] }), false);
eq("일정 설정 안 됨: 매월 주 미지정", C.schedSet({ schedType: "monthly", schedM: { week: 0 } }), false);

// ---------- 앞으로의 모임 목록
const NOW = new Date(2026, 9, 5); // 2026-10-05 (월)
const wk = { regularDays: [6] }; // 매주 토
let M = C.meetingsAhead(wk, NOW, 21);
eq("일정: 매주 토요일 3번", M.map(m => m.dk), ["20261010", "20261017", "20261024"]);
M = C.meetingsAhead({ ...wk, sched: { "20261014": { title: "추가", start: "19:00" }, "20261017": { off: true } } }, NOW, 21);
eq("일정: 추가 모임 들어가고 취소한 날 빠짐", M.map(m => m.dk + ":" + m.kind), ["20261010:reg", "20261014:extra", "20261024:reg"]);
M = C.meetingsAhead({ ...wk, sched: { "20261010": { start: "10:00", memo: "시간 변경" } } }, NOW, 7);
eq("일정: 정기 날 시간만 변경", [M[0].kind, M[0].start, M[0].memo], ["reg", "10:00", "시간 변경"]);
M = C.meetingsAhead({ ...wk, mtgOverride: { from: "20261010", date: "20261011", start: "09:00" } }, NOW, 9);
eq("일정: 예전 방식 날짜 이동 호환", M.map(m => m.dk + ":" + (m.start || "")), ["20261011:09:00"]);
M = C.meetingsAhead({ ...wk, mtgOverride: { from: "20261010", off: true } }, NOW, 9);
eq("일정: 예전 방식 취소 호환", M.length, 0);
M = C.meetingsAhead({ ...wk, monthly: { on: true, week: 5, dow: 6 } }, NOW, 30);
eq("일정: 월례대회 표시(마지막 토)", M.filter(m => m.monthly).map(m => m.dk), ["20261031"]);
M = C.meetingsAhead({ schedType: "none", sched: { "20261020": { title: "번개" }, "20260930": { title: "지난" } } }, NOW, 30);
eq("일정: 비정기는 추가 모임만, 지난 일정 제외", M.map(m => m.dk), ["20261020"]);
eq("모임 종류: 정기", C.kindOf(wk, "20261010"), "정기모임");
eq("모임 종류: 월례대회", C.kindOf({ ...wk, mdays: { "20261010": true } }, "20261010"), "월례대회");
eq("모임 종류: 추가 모임은 비움", C.kindOf({ ...wk, sched: { "20261014": {} } }, "20261014"), "");

// ---------- 개인·클럽 기록 겹침
const pl = n => ({ n });
const own = (id, d, pa, op, a, b) => ({ src: "own", docId: id, date: d, t1: [pl("나"), pl(pa)], t2: op.map(pl), scoreA: a, scoreB: b });
const clb = (id, d, pa, op, a, b) => ({ src: "club", clubGameId: id, date: d, t1: [pl("나"), pl(pa)], t2: op.map(pl), scoreA: a, scoreB: b });
const PG = [own("o1", "20260920", "손윤지", ["김민지", "박서연"], 6, 4), clb("g1", "20260920", "손 윤지", ["박서연", "김민지"], 6, 4),
  own("o2", "20260920", "이수진", ["최지현", "정하늘"], 6, 3), clb("g2", "20260920", "이수진", ["최지현", "정하늘"], 4, 6),
  own("o3", "20260921", "A", ["B", "C"], 6, 1), clb("g3", "20260921", "A", ["B", "X"], 6, 1), own("o4", "20260922", "A", ["B", "C"], 6, 0)];
let DP = C.findDups(PG);
eq("겹침: 확정(띄어쓰기·순서 무시)", DP.sure.map(([o, c]) => o.docId + "=" + c.clubGameId), ["o1=g1"]);
eq("겹침: 점수 다름·한 명 다름은 비슷한 경기", DP.maybe.map(([o, c]) => o.docId + "=" + c.clubGameId), ["o2=g2", "o3=g3"]);
eq("겹침: 둘 다 두기로 고른 건 제외", C.findDups(PG, ["o1"]).sure.length, 0);

// ---------- 오늘 모임 단계
const T0 = (h, mi) => new Date(2026, 9, 5, h, mi);
eq("단계: 시작 전", C.mPhase({ today: true }, "13:00", "16:00", T0(12, 59)), "before");
eq("단계: 진행 중", C.mPhase({ today: true }, "13:00", "16:00", T0(13, 0)), "during");
eq("단계: 종료 후", C.mPhase({ today: true }, "13:00", "16:00", T0(16, 0)), "after");
eq("단계: 일찍 종료", C.mPhase({ today: true, ended: true }, "13:00", "16:00", T0(14, 0)), "after");
eq("단계: 오늘이 아니면 모임 전", C.mPhase({ today: false }, "13:00", "16:00", T0(20, 0)), "before");

// ---------- 비슷한 회원 이름
const NM = ["김민지", "이수진", "박서연A", "박서연B", "John Kim"];
eq("이름: 띄어쓰기", C.simName("김 민지", NM), "김민지");
eq("이름: 한 글자 오타", C.simName("김민기", NM), "김민지");
eq("이름: 성 빠짐(끝부분)", C.simName("수진", NM), "이수진");
eq("이름: 대소문자", C.simName("john kim", NM), "John Kim");
eq("이름: 후보가 둘이면 묻지 않음", C.simName("박서연", NM), "");
eq("이름: 전혀 다른 이름", C.simName("최지현", NM), "");
eq("이름: 한 글자 이름은 묻지 않음", C.simName("민", NM), "");

// ---------- 명단 붙여넣기
eq("명단: 쉼표·줄바꿈", C.parseNames("김민지, 이수진\n박서연"), ["김민지", "이수진", "박서연"]);
eq("명단: 띄어쓰기로 나열", C.parseNames("김민지 이수진 박서연"), ["김민지", "이수진", "박서연"]);
eq("명단: 번호·괄호·이모지 정리", C.parseNames("1. 김민지(방장)\n2) 이수진 🎾\n[총무] 박서연"), ["김민지", "이수진", "박서연"]);
eq("명단: 중복 제거", C.parseNames("김민지\n김민지, 이수진"), ["김민지", "이수진"]);
eq("명단: 영문 이름 유지", C.parseNames("John Kim, 최지현"), ["John Kim", "최지현"]);

// ---------- 성별로 경기형태
const Pg = g => ({ k: Math.random() + "", g });
eq("형태: 남복", C.mtOfP([Pg("m"), Pg("m")], [Pg("m"), Pg("m")]), "mens");
eq("형태: 여복", C.mtOfP([Pg("f"), Pg("f")], [Pg("f"), Pg("f")]), "womens");
eq("형태: 혼복", C.mtOfP([Pg("m"), Pg("f")], [Pg("f"), Pg("m")]), "mixed");
eq("형태: 남남 vs 여여는 복식", C.mtOfP([Pg("m"), Pg("m")], [Pg("f"), Pg("f")]), "doubles");
eq("형태: 3:1은 복식", C.mtOfP([Pg("m"), Pg("m")], [Pg("m"), Pg("f")]), "doubles");
eq("형태: 성별 모름 포함은 복식", C.mtOfP([Pg("m"), Pg("")], [Pg("f"), Pg("m")]), "doubles");
eq("형태: 단식", C.mtOfP([Pg("m")], [Pg("f")]), "single");

// ---------- 순번제 팀 나누기
const P = (k, p) => ({ k, n: k, p });
const tl0 = () => 1;
let t = C.pickTeams([P("a", "fore"), P("b", "fore"), P("c", "back"), P("d", "back")], {}, {}, tl0, false);
eq("팀: 포+백으로 짝", t.map(x => x.map(p => p.p).sort().join("+")), ["back+fore", "back+fore"]);
t = C.pickTeams([P("a", "either"), P("b", "either"), P("c", "either"), P("d", "either")], { "a|b": 3 }, {}, tl0, false);
eq("팀: 자주 짝한 a·b는 떨어뜨림", t.some(x => x.map(p => p.k).sort().join() === "a,b"), false);
const tier = { a: 0, b: 0, c: 3, d: 3 };
t = C.pickTeams([P("a", "either"), P("b", "either"), P("c", "either"), P("d", "either")], {}, {}, p => tier[p.k], true);
eq("팀: Tier 균형(강+약)", t.map(x => x.map(p => tier[p.k]).reduce((s, v) => s + v, 0)), [3, 3]);

// ---------- 동기화 병합(바뀐 것만 받기)
let c = { docs: {}, last: 0 };
C.mergeDocs(c, [{ _id: "g1", updatedAt: 100 }, { _id: "g2", updatedAt: 200 }], true);
eq("병합: 전체 받기", Object.keys(c.docs).sort(), ["g1", "g2"]);
eq("병합: 마지막 수정 시각", c.last, 200);
C.mergeDocs(c, [{ _id: "g1", updatedAt: 300, deleted: true }, { _id: "g3", updatedAt: 250 }], false);
eq("병합: 삭제 표시는 빠지고 새 것은 추가", Object.keys(c.docs).sort(), ["g2", "g3"]);
C.mergeDocs(c, [{ _id: "g4", updatedAt: 400, mine: false }], false, x => x.mine !== false);
eq("병합: 내 경기 아닌 것은 보관 안 함", "g4" in c.docs, false);
eq("병합: 서버 시각 변환", C.clean({ _id: "x", updatedAt: { toMillis: () => 123 } }).updatedAt, 123);

// ---------- 대회 성적
const pres = g => (g.a > g.b ? "w" : g.a < g.b ? "l" : "d");
const G = (date, label, stage, a, b) => ({ cat: "tour", label, date, stage, a, b });
const R = C.tourResults([
  G("20260910", "A오픈", "예선 1", 6, 3), G("20260911", "A오픈", "16강", 6, 2), G("20260911", "A오픈", "8강", 3, 6),
  G("20260920", "B대회", "4강", 6, 4), G("20260920", "B대회", "결승", 6, 5),
  G("20260925", "C컵", "4강", 6, 1),
  G("20261001", "A오픈", "예선 1", 2, 6),
], pres);
eq("대회 성적", R.map(r => `${r.label}:${r.result}`), ["A오픈:예선", "C컵:결승 진출", "B대회:우승", "A오픈:8강"]);

// ---------- 해시 분산(30일 갱신 날짜가 몰리지 않는지)
const days = new Set(Array.from({ length: 40 }, (_, i) => 15 + C.hsh(`uid${i}_cg_club${i * 7}`) % 30));
eq("갱신 날짜 분산(40개 키 → 10일 이상에 흩어짐)", days.size >= 10, true);

// ---------- 기록 회차 묶기
const GR = (id, round, court, source) => ({ id, round, court, source });
let RG = C.groupRounds([GR("a", 2, 1), GR("b", 1, 2), GR("c", 1, 1), GR("d", 0, 0, "photo"), GR("e", 2, 2, "draw")]);
eq("회차: 1회차부터, 회차 안은 코트순, 회차 없음은 기타로", RG.map(x => x.k + x.n + ":" + x.gs.map(g => g.id).join("")), ["r1:cb", "r2:ae", "x0:d"]);
RG = C.groupRounds([GR("k_20261004_q3", 3, 1, "queue"), GR("k_20261004_q1", 1, 2, "queue")]);
eq("회차: 순번제 순서는 회차가 아님(경기 순서대로)", RG.map(x => x.k + ":" + x.gs.map(g => g.round).join(",")), ["q:1,3"]);
eq("회차: 회차 정보 없으면 한 묶음", C.groupRounds([GR("a", 0, 0), GR("b", undefined, 0)]).map(x => x.k), ["x"]);
eq("회차: 빈 목록", C.groupRounds([]), []);

// ---------- 여러 경기 이름 겹침
let DN = C.dupNames([["김민지", "이수진", "박서연", "최지현"], ["김 민지", "A", "B", "C"], ["D", "E", "D", "F"]]);
eq("겹침: 한 경기 안 중복", DN.self, [2]);
eq("겹침: 여러 경기에 같은 사람(띄어쓰기 무시)", DN.cross.map(c => c.n + ":" + c.gi.join(",")), ["김민지:0,1"]);
DN = C.dupNames([["김민지", "이수진", "박서연", "최지현"]], [{ nm: ["이수진", "X", "Y", "Z"], court: 2 }, { nm: ["이수진", "P", "Q", "R"], court: 3 }]);
eq("겹침: 이미 저장된 경기(한 번만)", DN.old, [{ n: "이수진", court: 2 }]);
eq("겹침: 없음", C.dupNames([["a", "b", "c", "d"], ["e", "f", "g", "h"]]), { self: [], cross: [], old: [] });

// ---------- 배지
const BG = (date, round, court, a, b, A, B) => ({ date, round, court, t1: A.map(k => ({ k, n: k })), t2: B.map(k => ({ k, n: k })), scoreA: a, scoreB: b });
const BGS = [BG("20260905", 1, 1, 6, 2, ["a", "b"], ["c", "d"]), BG("20260905", 2, 1, 6, 3, ["a", "c"], ["b", "d"]), BG("20260905", 3, 1, 2, 6, ["a", "d"], ["b", "c"]),
  BG("20260912", 1, 1, 6, 4, ["b", "c"], ["a", "g:손님"]), BG("20260912", 2, 1, 6, 0, ["b", "d"], ["a", "c"])];
let TB = C.pTable(BGS.filter(g => g.date === "20260905"));
eq("성적표: a 2승1패, 득실 +3", [TB.P.a.w, TB.P.a.l, TB.P.a.df], [2, 1, 3]);
eq("성적표: 게스트 제외·페어", [Object.keys(C.pTable(BGS).P).sort(), C.pTable(BGS).PR["a|b"].g], [["a", "b", "c", "d"], 1]);
eq("배지 1위: 동률이면 승→패→득실로", C.topK([{ k: "x", x: 3, w: 3, l: 1, df: 5 }, { k: "y", x: 3, w: 3, l: 1, df: 8 }]).map(r => r.k), ["y"]);
eq("1위: 승이 다르면 공동 아님(100%라도 4승 vs 2승1무)", C.topK([{ k: "x", x: 100, w: 4, l: 0, df: 9 }, { k: "y", x: 100, w: 2, l: 0, df: 3 }]).map(r => r.k), ["x"]);
eq("동률 판정: 값·승·패만 봄", [C.rankTie({ x: 75, w: 3, l: 1, df: 4 }, { x: 75, w: 3, l: 1, df: -2 }), C.rankTie({ x: 75, w: 3, l: 1 }, { x: 75, w: 3, l: 2 }), C.rankTie({ x: 2 }, { x: 2 })], [true, false, true]);
eq("공동 3위가 세 명이면 세 명 모두 3위, 다음은 6위", (() => { const r = [{ x: 100, w: 4, l: 0, df: 8 }, { x: 100, w: 2, l: 0, df: 3 }, { x: 75, w: 3, l: 1, df: 6 }, { x: 75, w: 3, l: 1, df: 4 }, { x: 75, w: 3, l: 1, df: 1 }, { x: 50, w: 2, l: 2, df: 0 }].sort(C.rankCmp), a = []; r.forEach((q, i) => { a[i] = i && C.rankTie(q, r[i - 1]) ? a[i - 1] : i + 1 }); return a })(), [1, 2, 3, 3, 3, 6]);
eq("1위: 완전 동률은 공동", C.topK([{ k: "x", x: 2 }, { k: "y", x: 2 }, { k: "z", x: 1 }]).map(r => r.k), ["x", "y"]);
eq("1위: 0이면 없음", C.topK([{ k: "x", x: 0 }]), []);
let BD = C.badges(BGS, [{ k: "a", date: "20260905" }, { k: "a", date: "20260912" }, { k: "b", date: "20260905" }], { isMon: d => d === "20260912" });
const bf = (t, per, pk) => BD.filter(b => b.t === t && b.per === per && b.pk === pk).map(b => b.k).sort();
eq("배지: 9/5 최다승(a·b 2승1패, 득실 +5인 b)", bf("mw", "d", "20260905"), ["b"]);
eq("배지: 9/12 최다승(월례 표시)", [bf("mw", "d", "20260912"), BD.find(b => b.pk === "20260912").mon], [["b"], true]);
eq("배지: 9월 출석왕", bf("att", "m", "202609"), ["a"]);
eq("배지: 9월 최다승 b(4승)", bf("mw", "m", "202609"), ["b"]);
eq("배지: 승률왕(5경기 이상 중 b 4승1패)", bf("win", "m", "202609"), ["b"]);
eq("배지: 5경기 미만은 승률왕 제외", C.badges(BGS.slice(0, 3)).some(b => b.t === "win"), false);
eq("배지: 분기·연 키", [C.perKey("q", "20260905"), C.perKey("y", "20260905")], ["2026Q3", "2026"]);
eq("배지: 꺼 둔 항목은 없음", C.badges(BGS, [], { off: ["mw"] }).some(b => b.t === "mw"), false);

// ---------- 같은 경기 찾기
const PGx = (id, d, pa, op, a, b) => ({ src: "own", docId: id, date: d, t1: [{ n: "나" }, { n: pa }], t2: op.map(n => ({ n })), scoreA: a, scoreB: b });
eq("같은 경기: 띄어쓰기·상대 순서 무시", C.sameGame(PGx("1", "20261007", "종은", ["기쁨", "소현"], 6, 3), PGx("2", "20261007", "종 은", ["소현", "기쁨"], 6, 3), 1), true);
eq("같은 경기: 점수 다르면 아님", C.sameGame(PGx("1", "20261007", "종은", ["기쁨", "소현"], 6, 3), PGx("2", "20261007", "종은", ["기쁨", "소현"], 6, 4), 1), false);
const CGx = (A, B, a, b) => ({ date: "20261007", t1: A.map(n => ({ n })), t2: B.map(n => ({ n })), scoreA: a, scoreB: b });
eq("같은 경기(클럽): 팀 순서 바뀌어도 같음", C.sameGame(CGx(["a", "b"], ["c", "d"], 6, 3), CGx(["d", "c"], ["b", "a"], 3, 6)), true);
eq("여러 번 저장된 경기 묶음", C.exactDups([PGx("1", "20261007", "종은", ["기쁨", "소현"], 6, 3), PGx("2", "20261007", "종은", ["기쁨", "소현"], 6, 3), PGx("3", "20261007", "종은", ["기쁨", "소현"], 6, 3), PGx("4", "20261007", "윤지", ["재이", "소라"], 6, 1)]).map(g => g.map(x => x.docId)), [["1", "2", "3"]]);
eq("그대로 두기로 한 경기는 제외", C.exactDups([PGx("1", "20261007", "a", ["b", "c"], 6, 3), PGx("2", "20261007", "a", ["b", "c"], 6, 3)], ["2"]).length, 0);

// ---------- 클럽·대회별 묶기
const LG = (date, cat, label) => ({ date, cat, label });
const GL = C.groupLabel([LG("20260901", "tour", "A오픈"), LG("20260902", "tour", "A오픈"), LG("20260920", "tour", "A오픈"), LG("20260910", "club", "Club Jade"), LG("20260911", "club", "Club Jade"), LG("20260912", "etc", "")]);
eq("묶기: 같은 대회도 3일 넘게 떨어지면 따로, 최근 순", GL.map(g => g.label + ":" + g.gs.length), ["A오픈:1", "기타:1", "Club Jade:2", "A오픈:2"]);

// ---------- 지난달 요약
eq("이전 달: 1월 → 작년 12월", C.prevYm("202601"), "202512");
eq("이전 달: 10월 → 9월", C.prevYm("202610"), "202609");
const RC = [{ date: "20260903", r: "w", ppl: ["철수", "영희", "민수"] }, { date: "20260910", r: "l", ppl: ["철 수", "지민"] }, { date: "20260917", r: "w", ppl: ["영희"] }, { date: "20260920", r: "d", ppl: ["철수"] },
  { date: "20260805", r: "w", ppl: [] }, { date: "20260806", r: "l", ppl: [] }, { date: "20261001", r: "w", ppl: ["x"] }];
const R9 = C.monthRecap(RC, "202609");
eq("요약: 경기·승패·승률(무승부 제외)", [R9.g, R9.w, R9.l, R9.d, R9.rate], [4, 2, 1, 1, 67]);
eq("요약: 지난달보다 승률 변화", R9.diff, 17);
eq("요약: 가장 많이 만난 사람(띄어쓰기 무시)", R9.top, { n: "철수", g: 3 });
eq("요약: 경기 없는 달", C.monthRecap(RC, "202607"), { g: 0, w: 0, l: 0, d: 0, rate: null, diff: null, top: null });

// ---------- 이 클럽에 왔던 게스트
const GA=[{guest:true,status:"in",name:"민수",date:"20261001"},{guest:true,status:"in",name:"민수",date:"20261010"},{guest:true,status:"out",name:"지영",date:"20261012"},
 {guest:true,status:"in",name:"지영",date:"20260901"},{guest:false,status:"in",name:"회원",date:"20261013"},{guest:true,status:"in",name:"미래",date:"20261020"},{guest:true,status:"in",name:" 가람 ",date:"20261010"}];
eq("게스트: 이름별 마지막 날·최근 순·불참/회원/미래 제외", C.guestRecent(GA,"20261014"), [{n:"가람",last:"20261010"},{n:"민수",last:"20261010"},{n:"지영",last:"20260901"}]);
eq("게스트: 기록 없음", C.guestRecent(null,"20261014"), []);
eq("며칠 전", ["20261014","20261013","20261011","20261007","20260924","20260914","20260714"].map(d=>C.agoLab(d,"20261014")), ["오늘","어제","3일 전","1주 전","2주 전","1달 전","3달 전"]);
eq("코트 시간 없음", C.courtSlots(null,3,720,36), {full:[0,1,2],part:[]});
eq("코트3 14시까지 · 4회차(13:48)", C.courtSlots([{s:"12:00",e:"15:00"},{s:"12:00",e:"15:00"},{s:"12:00",e:"14:00"}],3,828,36), {full:[0,1],part:[2]});
eq("코트3 14시까지 · 3회차(13:12)", C.courtSlots([{s:"12:00",e:"15:00"},{s:"12:00",e:"15:00"},{s:"12:00",e:"14:00"}],3,792,36), {full:[0,1,2],part:[]});
eq("코트3 14시까지 · 5회차(14:24)", C.courtSlots([{s:"12:00",e:"15:00"},{s:"12:00",e:"15:00"},{s:"12:00",e:"14:00"}],3,864,36), {full:[0,1],part:[]});
eq("늦게 여는 코트", C.courtSlots([{s:"12:00",e:"15:00"},{s:"13:00",e:"15:00"}],2,720,40).full, [0]);
eq("사진 포/백", [["포","백"],["백","포"],["포",null],[null,"백"],[null,"포"],["F","B"],["포","포"],null,[null,null],["듀스","애드"]].map(C.phPos), [0,1,0,0,1,0,2,2,2,0]);

// ---------- 코트 예약전(1107-27)
eq("예약전: 칸 목록", C.rcKeys([[19,21],[21,23]],[1,2]), ["19-21_1","19-21_2","21-23_1","21-23_2"]);
eq("예약전: 슬롯 추가 1시간", C.rcAddSlot([], 12, 1), [[12,13]]);
eq("예약전: 슬롯 추가 2시간이 다음 슬롯과 겹치면 그 앞까지", C.rcAddSlot([[13,14]], 12, 2), [[12,13],[13,14]]);
eq("예약전: 이미 슬롯 안", C.rcAddSlot([[12,14]], 13, 1), null);
eq("예약전: 24시 넘지 않음", C.rcAddSlot([], 23, 2), [[23,24]]);
eq("예약전: 끝 시각 고르기", C.rcEnds([[12,13],[16,17]], 12), [13,14,15,16]);
eq("코트 잡기: 시간대 나누기 1시간", C.rcSplit([[10,14]],1), [[10,11],[11,12],[12,13],[13,14]]);
eq("코트 잡기: 시간대 나누기 2시간 남는 칸", C.rcSplit([[10,15]],2), [[10,12],[12,14],[14,15]]);
eq("코트 잡기: 떨어진 범위 두 개", C.rcSplit([[19,21],[10,12]],1), [[10,11],[11,12],[19,20],[20,21]]);
eq("코트 잡기: 겹치는 범위는 앞 것 우선", C.rcSplit([[10,12],[11,13]],1), [[10,11],[11,12],[12,13]]);
eq("코트 잡기: 예전 슬롯 묶기", C.rcMerge([[12,13],[10,12],[19,21]]), [[10,13],[19,21]]);
eq("코트 잡기: 코트 이름 표시", [C.rcCn("3"),C.rcCn(3),C.rcCn("A")], ["3번","3번","A"]);
eq("코트 잡기: 번호 늘리기", C.rcGrow(["1","2","3"],5), ["1","2","3","4","5"]);
eq("코트 잡기: 알파벳 늘리기", C.rcGrow(["A","B"],3), ["A","B","C"]);
eq("코트 잡기: 섞이면 번호", C.rcGrow(["A","실내1"],3), ["A","실내1","1"]);
eq("코트 잡기: 줄이기", C.rcGrow(["1","2","3"],2), ["1","2"]);
eq("코트 잡기: 숫자→알파벳", C.rcSwap(["1","2","실내"]).names, ["A","B","실내"]);
eq("코트 잡기: 알파벳→숫자", C.rcSwap(["A","B","C"]), {names:["1","2","3"],map:{A:"1",B:"2",C:"3"}});
eq("코트 잡기: 바꾸면 겹치면 그대로", C.rcSwap(["1","A"]).names, ["1","A"]);
const RW = { rep: 1, dow: 5, at: "09:00" };
eq("예약전: 오픈일 당일(오픈 전)", C.rcOpenDay(RW, new Date(2026,11,18,8,0)), "20261218");
eq("예약전: 오픈 다음 날까지 지난 오픈", C.rcOpenDay(RW, new Date(2026,11,19,22,0)), "20261218");
eq("예약전: 이틀 뒤엔 다음 주", C.rcOpenDay(RW, new Date(2026,11,20,0,1)), "20261225");
eq("예약전: 평일엔 이번 주 금요일", C.rcOpenDay(RW, new Date(2026,11,15,10,0)), "20261218");
eq("예약전: 한 번만", C.rcOpenDay({ rep: 0, od: "20261230" }, new Date(2026,11,15)), "20261230");
let RA = C.rcAuto(["a","b","c","d"], ["a","b"], ["k","p","j","l","c","o","h","g"], ["k","p","j"], {});
eq("예약전: ★사람이 ★칸에 하나씩", [RA.a[0], RA.b[0]], ["k","p"]);
eq("예약전: 모두 한 번씩 배정", Object.values(RA).flat().sort(), ["c","g","h","j","k","l","o","p"]);
eq("예약전: 남은 ★사람은 ★칸", RA.a.includes("j") || RA.b.includes("j"), true);
eq("예약전: 고르게 퍼짐", Object.values(RA).map(x => x.length).sort(), [2,2,2,2]);
RA = C.rcAuto(["a","b"], [], ["x","y","z"], [], { b: ["z"] });
eq("예약전: 고정은 그대로", RA.b[0], "z");
eq("예약전: 고정 빼고 적은 칸부터", RA, { a: ["x","y"], b: ["z"] });
eq("예약전: 칸 상태 오픈 전", C.rcCell({ k: ["a"] }, {}, "k", false).st, "plan");
eq("예약전: 칸 상태 확보", C.rcCell({ k: ["a","b"] }, { b: { k: "k", r: "ok" } }, "k", true), { st: "ok", ok: ["b"], wait: [] });
eq("예약전: 칸 상태 대기", C.rcCell({ k: ["a","b"] }, { b: { k: "k", r: "no" } }, "k", true), { st: "wait", ok: [], wait: ["a"] });
eq("예약전: 칸 상태 실패", C.rcCell({ k: ["a"] }, { a: { k: "k", r: "no" } }, "k", true).st, "no");

// ---------- 카톡 캡처(1107-36)
const KM=[{k:"u1",n:"김효진"},{k:"u2",n:"박민경"},{k:"o:a",n:"김유정"},{k:"u4",n:"고은지"},{k:"u5",n:"이은현"},{k:"u6",n:"김지형"}];
eq("카톡: 꼬리말 떼기", C.kcClean("김효진언니"), "김효진");
eq("카톡: 짧은 이름은 그대로", C.kcClean("형님"), "형님");
eq("카톡: 같은 이름", C.kcMatch("고은지", KM, {}), {k:"u4",how:"same"});
eq("카톡: 언니 떼고 같은 이름", C.kcMatch("김효진언니", KM, {}), {k:"u1",how:"same"});
eq("카톡: 이름 끝 형은 그대로 맞음", C.kcMatch("김지형", KM, {}), {k:"u6",how:"same"});
eq("카톡: 비슷한 이름(한 명)", C.kcMatch("유정언니", KM, {}), {k:"o:a",how:"like"});
eq("카톡: 기억한 짝 먼저", C.kcMatch("Lucia seungeun_J", KM, {"Lucia seungeun_J":"u2"}), {k:"u2",how:"map"});
eq("카톡: 없는 회원 짝은 무시", C.kcMatch("Lucia", KM, {"Lucia":"zz"}), null);
eq("카톡: 못 찾음", C.kcMatch("Tatiana", KM, {}), null);
eq("카톡: 비슷한 이름 여러 명이면 못 찾음", C.kcMatch("김", KM, {}), null);
eq("카톡: 고르기 순서", C.kcRank("민경이", KM)[0].k, "u2");
eq("카톡: 투표 항목", ["참석","놀참","불참","못가요","참가"].map(C.kcOpt), ["in","np","out","out","in"]);

// ---------- 코트 잡기: 다른 코트로 알린 칸이 표 안이면 그 칸 확보(1107-39)
{const asg={"14-15_2":["a","b"],"12-14_4":["me"]},res={me:{r:"no",k:"12-14_4",x:[{s:14,e:15,c:"2"},{s:14,e:15,c:"6"}]}};
eq("코트 잡기: 다른 코트 알림이 표 칸이면 확보", C.rcCell(asg,res,"14-15_2",true), {st:"ok",ok:["me"],wait:[]});
eq("코트 잡기: 내 칸은 그대로 실패", C.rcCell(asg,res,"12-14_4",true).st, "no");
eq("코트 잡기: 표에 없는 칸만 기타", C.rcEtc(res, C.rcKeys([[12,14],[14,15]],["1","2","3","4","5"])), [{w:"me",s:14,e:15,c:"6"}]);}

eq("게스트: 마지막으로 온 날 성별도", C.guestRecent([{guest:true,status:"in",date:"20261001",name:"가람",gender:"m"},{guest:true,status:"in",date:"20261010",name:"가람",gender:"f"},{guest:true,status:"in",date:"20261011",name:"나래"}],"20261014"), [{n:"나래",last:"20261011"},{n:"가람",last:"20261010",g:"f"}]);

console.log(`\n${fail ? "❌" : "✅"} 통과 ${pass} · 실패 ${fail}`);
if (fail) process.exit(1);
