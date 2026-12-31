import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { Video } from './video';

const markup = renderToStaticMarkup(
  <Video caption="一覧から移る" height={520} src="/morph.webm" width={616} />,
);

describe('Video', () => {
  describe('正常系', () => {
    it('自動では再生せず、コントロールで再生させる', () => {
      expect(markup).toMatch(/<video[^>]* controls=""/u);
      expect(markup).not.toMatch(/autoplay/iu);
    });

    it('iPhone でも全画面にせず、記事の中で再生する', () => {
      expect(markup).toMatch(/<video[^>]* playsInline=""/u);
    });

    it('読み込む前から幅と高さの枠を取る', () => {
      expect(markup).toMatch(/<video[^>]* height="520"/u);
      expect(markup).toMatch(/<video[^>]* width="616"/u);
    });

    it('説明を図の見出しとして読ませる', () => {
      expect(markup).toMatch(/<figcaption[^>]*>一覧から移る<\/figcaption>/u);
      expect(markup).not.toMatch(/aria-hidden/u);
    });
  });
});
