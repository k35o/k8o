type SiteEntry = {
  title: string;
  link: `/${string}` | `https://${string}`;
  description: string;
};

export const siteEntries: readonly SiteEntry[] = [
  {
    title: 'Blog',
    link: '/blog',
    description: 'Webフロントエンドを中心に、日々のことも書いています。',
  },
  {
    title: 'Talks',
    link: '/talks',
    description: '過去の登壇テーマや資料へのリンクをまとめています。',
  },
  {
    title: 'Artifacts',
    link: '/artifacts',
    description: '自作のライブラリやツール、設定をまとめています。',
  },
  {
    title: 'Readings',
    link: '/reading-list',
    description: 'AIとWebフロントエンドまわりの記事を集めています。',
  },
  {
    title: 'Browser Support',
    link: '/browser-support',
    description: 'Webプラットフォーム機能のブラウザ対応状況を追跡します。',
  },
  {
    title: 'Hex Sense',
    link: '/hex-sense',
    description: '色からHexコードを当てたり、Hexコードから色を選ぶクイズです。',
  },
  {
    title: 'Spin Sense',
    link: '/spin-sense',
    description:
      '↑と↓のどちらが入るか、もう決まっているマスを1つ見つけるパズルです。',
  },
  {
    title: 'Black Hole',
    link: '/black-hole',
    description:
      'このサイトにブラックホールを放ち、文字を曲げて飲み込ませます。',
  },
  {
    title: 'matière',
    link: 'https://matiere.k8o.me',
    description:
      'へらで絵の具をのせて描く、油絵のようなお絵かきWebアプリです。',
  },
];
