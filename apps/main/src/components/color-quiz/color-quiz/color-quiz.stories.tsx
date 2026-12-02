import { expect, within } from 'storybook/test';

import preview from '../../../../.storybook/preview';
import { ColorQuiz } from './color-quiz';

const meta = preview.meta({
  title: 'app/color-quiz/color-quiz',
  component: ColorQuiz,
  // コンポーネント自体がMath.random()で出題色を生成するため、VRTの対象外にする
  parameters: { vrt: { skip: true } },
});

type Clicker = { click: (element: Element) => Promise<void> };

const chooseMode = async (
  canvasElement: HTMLElement,
  userEvent: Clicker,
  name: string,
): Promise<void> => {
  const toolbar = within(canvasElement).getByRole('toolbar', {
    name: '出題の形式',
  });
  const button = within(toolbar).getByRole('button', { name });
  await userEvent.click(button);
  await expect(button).toHaveAttribute('aria-pressed', 'true');
};

const optionsOf = (canvasElement: HTMLElement): HTMLElement[] =>
  within(
    within(canvasElement).getByRole('group', { name: /の選択肢$/ }),
  ).getAllByRole('button');

const statOf = (canvasElement: HTMLElement, term: string): string | null =>
  within(canvasElement).getByText(term).nextElementSibling?.textContent ?? null;

export const Primary = meta.story();

export const ColorToHexByDefault = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByRole('button', { name: '色からHex' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      canvas.getByRole('group', { name: 'Hexの選択肢' }),
    ).toBeInTheDocument();
    await expect(optionsOf(canvasElement)).toHaveLength(4);
    await expect(
      canvas.queryByRole('button', { name: '次の問題へ' }),
    ).not.toBeInTheDocument();
  },
});

export const HexToColorMode = meta.story({
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement);
    await chooseMode(canvasElement, userEvent, 'Hexから色');

    await expect(
      canvas.getByRole('group', { name: '色の選択肢' }),
    ).toBeInTheDocument();
    await expect(optionsOf(canvasElement)).toHaveLength(4);
  },
});

// 選択肢を押すとその場で判定し、押した選択肢が disabled になっても
// フォーカスが body に落ちず「次の問題へ」に移る
export const AnswerJudgesAtOnce = meta.story({
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement);

    await userEvent.click(optionsOf(canvasElement)[0] as HTMLElement);

    await expect(canvas.getByRole('status')).toHaveTextContent(
      /^(正解|不正解)。正解は #[0-9a-f]{6} です$/,
    );
    await expect(
      canvas.getByRole('button', { name: /（正解）$/ }),
    ).toBeDisabled();
    await expect(
      canvas.getByRole('button', { name: '次の問題へ' }),
    ).toHaveFocus();
    await expect(statOf(canvasElement, '正答')).toMatch(/^[01] \/ 1$/);
  },
});

export const FocusMovesToFirstOptionOnNext = meta.story({
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement);

    await userEvent.click(optionsOf(canvasElement)[0] as HTMLElement);
    await userEvent.click(canvas.getByRole('button', { name: '次の問題へ' }));

    const nextOptions = optionsOf(canvasElement);
    await expect(nextOptions[0]).toHaveFocus();
    await expect(nextOptions[0]).toBeEnabled();
    await expect(canvas.getByRole('status')).toBeEmptyDOMElement();
  },
});

export const CorrectAnswersBuildStreak = meta.story({
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement);
    // 色からHexでは、ステージの背景色が正解の色
    const answerCorrectly = async (): Promise<void> => {
      const stage = canvasElement.querySelector<HTMLElement>(
        '[style*="background-color"]',
      );
      const [r, g, b] = (stage?.style.backgroundColor.match(/\d+/g) ?? []).map(
        Number,
      );
      const hex = [r, g, b]
        .map((v) => (v ?? 0).toString(16).padStart(2, '0'))
        .join('');
      await userEvent.click(canvas.getByRole('button', { name: `#${hex}` }));
    };

    await answerCorrectly();
    await userEvent.click(canvas.getByRole('button', { name: '次の問題へ' }));
    await answerCorrectly();

    await expect(statOf(canvasElement, '連続正解')).toBe('2');
    await expect(statOf(canvasElement, '正答')).toBe('2 / 2');
  },
});

export const ScoreCarriesAcrossModes = meta.story({
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement);

    await userEvent.click(optionsOf(canvasElement)[0] as HTMLElement);
    await chooseMode(canvasElement, userEvent, 'Hexから色');

    await expect(
      canvas.queryByRole('button', { name: '次の問題へ' }),
    ).not.toBeInTheDocument();
    await userEvent.click(optionsOf(canvasElement)[0] as HTMLElement);

    await expect(statOf(canvasElement, '正答')).toMatch(/^[0-2] \/ 2$/);
  },
});
