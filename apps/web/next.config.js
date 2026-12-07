import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // 게시판 읽기 모듈은 묶지(bundle) 않고 그대로 불러온다.
  // 모듈이 자기 폴더의 certs/(학교 서버가 빠뜨린 중간 인증서)를 파일 경로로 읽기 때문.
  serverExternalPackages: ["@homenotice/core", "@homenotice/scraper", "cheerio"],
  // 저장소 전체(npm workspaces)를 기준으로 배포 파일을 모은다.
  outputFileTracingRoot: join(here, "..", ".."),
  outputFileTracingIncludes: {
    "/**": ["../../packages/scraper/certs/**"],
  },
  poweredByHeader: false,
};

export default nextConfig;
