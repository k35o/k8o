// 本文が取れない記事などに、日次の同期のたびに費用をかけ続けないための上限
export const MAX_SUMMARY_ATTEMPTS = 3;
// これより短い本文は要約しない。短いのは JS で描画するだけのページや購読の案内だけのページ、
// 変更履歴の短い項目で、要約しても中身が無い
export const MIN_SUMMARY_INPUT_CHARS = 300;
