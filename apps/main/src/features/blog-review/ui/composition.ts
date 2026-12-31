/** 日本語入力の変換を確定・取り消すキーかどうか。変換のためのキーでは、送ったり閉じたりしない */
export const isComposing = (event: KeyboardEvent): boolean =>
  // oxlint-disable-next-line typescript/no-deprecated -- Safari は確定の keydown より先に compositionend を届けて isComposing を下ろすので、keyCode の 229 でも見る
  event.isComposing || event.keyCode === 229;
