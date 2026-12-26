// meta の theme-color は CSS の変数を読めないので、ページの背景（--color-bg-surface）の値を書く。
// @k8ordo/ui/tokens から引くと、2 色のために全トークンが全ページの JS に入る
export const THEME_COLOR = {
  light: 'oklch(0.975 0.001 235)',
  dark: 'oklch(0.18 0.001 235)',
} as const;
