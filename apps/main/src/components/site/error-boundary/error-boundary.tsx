'use client';

import { useNavigationGeneration } from '@k8ordo/router/host';
import { Component } from 'react';
import type { FC, ReactNode } from 'react';

import { reportClientError } from '@/shared/browser/report-client-error';

import { SectionError } from './section-error';

type Props = {
  children: ReactNode;
  // 失敗したときに出すもの。渡さなければ失敗した部品だけを消し、ページの残りは描き続ける
  fallback?: ReactNode | ((error: unknown, reset: () => void) => ReactNode);
};

type CatchProps = Props & { generation: number };

type State = { failure: { error: unknown } | null; generation: number };

// React の error boundary は関数の部品では書けない
class Catch extends Component<CatchProps, State> {
  override state: State = { failure: null, generation: this.props.generation };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { failure: { error } };
  }

  // 失敗は、新しいページの木が画面に出た遷移で解く。パスは木が届く前に替わるので見ない
  static getDerivedStateFromProps(
    props: CatchProps,
    state: State,
  ): Partial<State> | null {
    if (props.generation === state.generation) {
      return null;
    }
    return { failure: null, generation: props.generation };
  }

  override componentDidCatch(error: unknown): void {
    reportClientError(error);
  }

  override render(): ReactNode {
    if (this.state.failure === null) {
      return this.props.children;
    }
    const { fallback = null } = this.props;
    return typeof fallback === 'function'
      ? fallback(this.state.failure.error, () => {
          this.setState({ failure: null });
        })
      : fallback;
  }
}

export const ErrorBoundary: FC<Props> = (props) => (
  <Catch generation={useNavigationGeneration()} {...props} />
);

// ページの主な中身を囲み、失敗した場所に案内を出す。
// 別のモジュールに置くと、ページのチャンクに入る。そのチャンクを読めないときに、案内まで一緒に
// 失われるので、どのページも読む ErrorBoundary と同じモジュールに置く
export const SectionBoundary: FC<{ children: ReactNode }> = ({ children }) => (
  <ErrorBoundary fallback={<SectionError />}>{children}</ErrorBoundary>
);
