'use client';

import { ViewTransition } from 'react';
import type { FC, ReactNode, ViewTransitionInstance } from 'react';

import { planTitleMove } from './title-move';
import type { Box } from './title-move';

const boxOf = (transform: string, width: string, height: string): Box => {
  const { e: x, f: y } = new DOMMatrix(transform);
  return {
    x,
    y,
    width: Number.parseFloat(width),
    height: Number.parseFloat(height),
  };
};

const moveTitle = (title: ViewTransitionInstance): (() => void) | undefined => {
  // ブラウザが作った動きから、元の場所と行き先を読む。動きを減らす設定では作られず、何もしない
  const generated = title.group.getAnimations();
  const [start] = generated
    .map(({ effect }) => effect)
    .filter((effect) => effect instanceof KeyframeEffect)
    .flatMap((effect) => effect.getKeyframes());
  if (start === undefined) return undefined;
  const from = boxOf(
    String(start['transform']),
    String(start['width']),
    String(start['height']),
  );
  for (const animation of generated) animation.cancel();
  const end = title.group.getComputedStyle();
  const to = boxOf(end.transform, end.width, end.height);

  const move = planTitleMove(from, to);
  const animations = [
    title.group.animate(move.group.keyframes, move.group.options),
    title.old.animate(move.old.keyframes, move.old.options),
    title.new.animate(move.new.keyframes, move.new.options),
  ];
  return () => {
    for (const animation of animations) animation.cancel();
  };
};

/**
 * 記事の題名。一覧と記事を行き来するとき、同じ記事の題名どうしがつながって動く。
 * 同じページに同じ記事を 2 つ置くときは、片方だけを囲む
 */
export const BlogTitleTransition: FC<{ slug: string; children: ReactNode }> = ({
  slug,
  children,
}) => (
  <ViewTransition
    default="none"
    name={`blog-title-${slug}`}
    onShare={moveTitle}
    share="blog-title"
  >
    {children}
  </ViewTransition>
);
