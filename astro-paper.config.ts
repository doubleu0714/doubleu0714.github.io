import { defineAstroPaperConfig } from "./src/types/config";

export default defineAstroPaperConfig({
  site: {
    url: "https://doubleu0714.github.io/",
    title: "내가 공부하려고",
    description: "개발하며 배운 것과 일상을 기록하는 블로그",
    author: "원형",
    profile: "https://github.com/doubleu0714",
    ogImage: "default-og.jpg",
    lang: "ko",
    timezone: "Asia/Seoul",
    dir: "ltr",
    // Google Search Console 소유권 확인용 메타태그 (GA 확인의 예비 수단)
    googleVerification: "mIBODJQ6whl9gWAbq6BIO-mFDFNtj29WgHYoNqTtIpU",
  },
  posts: {
    perPage: 10,
    perIndex: 5,
  },
  features: {
    lightAndDarkMode: true,
    // 기본 OG 폰트에 한글이 없어 글자가 깨지므로 끔. 한글 폰트를 넣으면 다시 켤 수 있음.
    dynamicOgImage: false,
    showArchives: true,
    showBackButton: true,
    editPost: {
      enabled: false,
    },
    search: "pagefind",
    toc: true,
  },
  socials: [
    { name: "github", url: "https://github.com/doubleu0714" },
  ],
  shareLinks: [
    { name: "facebook", url: "https://www.facebook.com/sharer.php?u=" },
    { name: "x",        url: "https://x.com/intent/post?url=" },
    { name: "mail",     url: "mailto:?subject=See%20this%20post&body=" },
  ],
});
