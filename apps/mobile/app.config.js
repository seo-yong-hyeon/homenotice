// app.json 에 더해, 커밋하지 않는 파일 경로를 넣는다.
// google-services.json(안드로이드 알림용 Firebase 설정)은 키가 들어 있어 GitHub 에 올리지 않는다.
//   - 이 컴퓨터: apps/mobile/google-services.json
//   - Expo 빌드 서버: EAS 환경변수 GOOGLE_SERVICES_JSON (파일 형식)
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
  },
});
