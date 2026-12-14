import "./globals.css";

export const metadata = {
  title: { default: "컴알림 · 새 가정통신문 알림", template: "%s · 컴알림" },
  description: "학교 홈페이지에 새 가정통신문이 올라오면 학부모·학생에게 알려 드리는 서비스",
};

export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1d23" },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>
        <a className="skip" href="#main">본문으로 건너뛰기</a>
        {children}
      </body>
    </html>
  );
}
