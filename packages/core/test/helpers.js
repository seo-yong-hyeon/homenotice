// 테스트 도우미: 가짜 게시판(scraper), 가짜 시계, 가짜 Expo 서버

/**
 * 가짜 scraper. board.posts 를 바꾸면 다음 fetchBoard 결과가 바뀐다.
 * details[externalId] 로 상세 결과를 정할 수 있다(없으면 목록 정보 그대로).
 */
export function fakeScraper({ posts = [], details = {}, method = "list" } = {}) {
  const s = {
    posts,
    details,
    method,
    fail: null, // Error 를 넣으면 fetchBoard 가 실패
    failDetail: new Set(), // 여기 있는 externalId 는 상세 읽기가 실패
    calls: { board: 0, detail: [] },
    async fetchBoard(board) {
      s.calls.board++;
      if (s.fail) throw s.fail;
      return {
        method: s.method,
        posts: s.posts.map((p) => ({
          ...p,
          category: /^\[([^\]]+)\]/.exec(p.title)?.[1] ?? null,
          notify: !(board.excludeKeywords || []).some((k) => p.title.includes(k)),
        })),
      };
    },
    async fetchPostDetail(board, post) {
      s.calls.detail.push(post.externalId);
      if (s.failDetail.has(post.externalId)) throw new Error("상세 화면 오류");
      return s.details[post.externalId] ?? { postedAt: post.postedAt ?? null, title: post.title, attachments: [] };
    },
  };
  return s;
}

/** 글 하나 만들기 */
export function post(id, title, postedAt = null) {
  return { externalId: String(id), title, url: `https://school.example/view?seq=${id}`, postedAt };
}

/** 원하는 때로 움직일 수 있는 시계 */
export function clock(iso) {
  let t = new Date(iso).getTime();
  const now = () => new Date(t);
  now.advance = (minutes) => (t += minutes * 60_000);
  now.set = (s) => (t = new Date(s).getTime());
  return now;
}

/**
 * 가짜 Expo 서버. invalid 에 든 토큰은 DeviceNotRegistered 로 답한다.
 * status 를 바꾸면 HTTP 오류를 흉내 낸다.
 */
export function fakeExpo({ invalid = [] } = {}) {
  const f = async (url, init) => {
    const messages = JSON.parse(init.body);
    f.requests.push({ url, headers: init.headers, messages });
    if (f.status !== 200) return { ok: false, status: f.status, json: async () => ({ errors: [{ message: "서버 오류" }] }) };
    return {
      ok: true,
      status: 200,
      json: async () => ({
        data: messages.map((m, i) =>
          invalid.includes(m.to)
            ? { status: "error", message: "not registered", details: { error: "DeviceNotRegistered" } }
            : { status: "ok", id: `ticket-${f.requests.length}-${i}` },
        ),
      }),
    };
  };
  f.requests = [];
  f.status = 200;
  return f;
}
