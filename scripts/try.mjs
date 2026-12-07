// 학교 홈페이지를 실제로 읽어 보는 시험 도구 (운영자 등록 화면이 하는 일을 터미널에서 미리 해 봄)
//   npm run try -- seyeon.gwe.ms.kr
//   npm run try -- seyeon.gwe.ms.kr bomoonms.djsch.kr nonsan.cnems.kr
//   게시판 주소를 직접 넣어도 됨: npm run try -- "http://dslove.cnees.kr/boardCnts/list.do?boardID=213406&m=0201&s=dslove"
import { detect, fetchBoard, fetchPostDetail, boardFromUrl, PLATFORMS } from "@homenotice/scraper";

const urlOf = (platform, config) => PLATFORMS[platform].boardUrl?.(config) ?? JSON.stringify(config);

async function show(board) {
  const { method, posts } = await fetchBoard(board);
  console.log(`  읽은 방법: ${method === "rss" ? "RSS" : "목록 화면"}   글 ${posts.length}개`);
  for (const p of posts.slice(0, 5)) console.log(`   · ${p.postedAt ?? "날짜?   "}  ${p.title}`);
  if (!posts.length) { console.log("  (아직 글이 없는 게시판)"); return; }
  const detail = await fetchPostDetail(board, posts[0]);
  if (detail.loginRequired) { console.log("  최신 글 상세: 로그인해야 볼 수 있음 (목록의 작성일·제목만 사용)"); return; }
  console.log(`  최신 글 상세: 작성일 ${detail.postedAt ?? "?"}, 첨부 ${detail.attachments.length}개${detail.attachments[0] ? ` (${detail.attachments[0].name})` : ""}`);
}

const sites = process.argv.slice(2);
if (!sites.length) {
  console.log("사용법: npm run try -- <학교 홈페이지 주소> [...]");
  process.exit(1);
}

for (const site of sites) {
  console.log(`\n━━ ${site}`);
  try {
    const direct = boardFromUrl(site);
    if (direct) {
      console.log(`  시스템: ${direct.platform}   (게시판 주소를 직접 입력)`);
      await show(direct);
      continue;
    }
    const d = await detect(site);
    if (!d.platform) {
      console.log(`  ✖ 아직 지원하지 않는 홈페이지예요 (${d.finalUrl})`);
      if (d.note) console.log(`    → ${d.note}`);
      continue;
    }
    if (!d.candidates.length) {
      console.log(`  ✖ ${d.platform} 형식인데 "가정통신" 이름의 메뉴가 없어요. 메뉴의 게시판들:`);
      if (d.note) console.log(`    → ${d.note}`);
      for (const b of d.boards.slice(0, 15)) console.log(`     - ${b.label || "(이름 없음)"}  ${urlOf(d.platform, b.config)}`);
      continue;
    }
    console.log(`  시스템: ${d.platform}   게시판 후보: ${d.candidates.map((c) => c.label + (c.path?.length ? `(${c.path.join(">")})` : "")).join(", ")}
  게시판 주소: ${urlOf(d.platform, d.candidates[0].config)}`);
    if (d.note) console.log(`  ⚠ ${d.note}`);
    await show({ platform: d.platform, config: d.candidates[0].config });
  } catch (e) {
    console.log(`  ✖ 오류: ${e.code ? `[${e.code}] ` : ""}${e.message}`);
  }
}
