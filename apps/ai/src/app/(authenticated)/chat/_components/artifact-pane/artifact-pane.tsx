'use client';

import { Alert, Badge, DropdownMenu, IconButton } from '@k8ordo/ui';
import { MaximizeIcon, PackageIcon, XIcon } from '@k8ordo/ui/icons';
import type { FC, Ref } from 'react';

import { AnchorLink } from '@/app/_components/anchor-link';
import type { HighlightFn } from '@/app/_components/highlighted-code';
import type {
  PaneArtifact,
  PaneVersion,
} from '@/features/agent/interface/conversation';
import type { ArtifactKind } from '@/features/artifacts/interface/artifact-kind';

import {
  ARTIFACT_VIEW_OPTIONS,
  ArtifactBody,
  codeOf,
} from '../../../_components/artifact-body';
import type { ArtifactView } from '../../../_components/artifact-body';
import { CopyCodeButton } from '../../../_components/copy-code-button';
import { ViewTabs } from '../../../_components/view-tabs';

import styles from './artifact-pane.module.css';

const PANE_TEXTS = {
  ui: {
    label: 'UI のプレビュー',
    stopped:
      '保存していない、途中までの UI です。続けるときはもう一度頼んでください',
  },
  slides: {
    label: 'スライドのプレビュー',
    stopped:
      '保存していない、途中までのスライドです。続けるときはもう一度頼んでください',
  },
} as const satisfies Record<ArtifactKind, { label: string; stopped: string }>;

type ArtifactPaneProps = {
  artifact: PaneArtifact;
  versions: readonly PaneVersion[];
  onSelectVersion: (toolCallId: string) => void;
  view: ArtifactView;
  onViewChange: (view: ArtifactView) => void;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onClose: () => void;
  // Storybook から server action を辿らないよう、呼び出し側から渡す。null ならハイライトしない
  highlight: HighlightFn | null;
  headingRef?: Ref<HTMLHeadingElement> | undefined;
};

export const ArtifactPane: FC<ArtifactPaneProps> = ({
  artifact,
  versions,
  onSelectVersion,
  view,
  onViewChange,
  expanded,
  onExpandedChange,
  onClose,
  highlight,
  headingRef,
}) => {
  const isGenerating = artifact.state === 'generating';
  const code = codeOf(artifact, view);
  return (
    <section
      aria-label={PANE_TEXTS[artifact.kind].label}
      className={styles.root}
    >
      <div className={styles.header}>
        <h2 className={styles.title} ref={headingRef} tabIndex={-1}>
          {artifact.title}
        </h2>
        {artifact.state === 'done' && versions.length >= 2 ? (
          <div className={styles.versions}>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger
                label={`版 ${artifact.version.toString()}`}
                size="sm"
              />
              <DropdownMenu.Content>
                <DropdownMenu.RadioGroup
                  changeAction={onSelectVersion}
                  label="表示する版"
                  value={artifact.toolCallId}
                >
                  {versions.map((version) => (
                    <DropdownMenu.RadioItem
                      key={version.toolCallId}
                      label={`版 ${version.version.toString()}`}
                      value={version.toolCallId}
                    />
                  ))}
                </DropdownMenu.RadioGroup>
              </DropdownMenu.Content>
            </DropdownMenu.Root>
          </div>
        ) : artifact.state === 'done' ? (
          <Badge label={`版 ${artifact.version.toString()}`} size="sm" />
        ) : null}
        {isGenerating ? (
          <p className={styles.progress}>{artifact.text}</p>
        ) : null}
        <div className={styles.actions}>
          {artifact.state === 'done' ? (
            <IconButton
              href={`/artifacts/${artifact.artifactId}?v=${artifact.version.toString()}`}
              label="作ったもののページを開く"
              renderAnchor={(props) => <AnchorLink {...props} />}
              size="sm"
            >
              <PackageIcon size="sm" />
            </IconButton>
          ) : null}
          <div className={styles.viewTabs}>
            <ViewTabs
              onChange={onViewChange}
              options={ARTIFACT_VIEW_OPTIONS[artifact.kind]}
              value={view}
            />
          </div>
          {view === 'preview' ? null : <CopyCodeButton code={code} />}
          <div className={styles.expand}>
            <IconButton
              aria-pressed={expanded}
              color="primary"
              label="全画面で見る"
              onClick={() => {
                onExpandedChange(!expanded);
              }}
              size="sm"
              variant={expanded ? 'solid' : 'skeleton'}
            >
              <MaximizeIcon size="sm" />
            </IconButton>
          </div>
          <div className={styles.close}>
            <IconButton label="プレビューを閉じる" onClick={onClose} size="sm">
              <XIcon size="sm" />
            </IconButton>
          </div>
        </div>
      </div>
      {artifact.state === 'stopped' ? (
        <div className={styles.notice}>
          <Alert message={PANE_TEXTS[artifact.kind].stopped} tone="warning" />
        </div>
      ) : null}
      {/* 別の呼び出しへ移ったら、生成 UI の入力やスクロール、スライドの位置を持ち越さない。
          見出しは作り直さず、新しい生成への追従や版の切り替えで、見出しのボタンのフォーカスを落とさない */}
      <ArtifactBody
        content={artifact}
        highlight={highlight}
        isGenerating={isGenerating}
        key={artifact.toolCallId}
        printable={false}
        view={view}
        waitingText={artifact.text}
      />
    </section>
  );
};
