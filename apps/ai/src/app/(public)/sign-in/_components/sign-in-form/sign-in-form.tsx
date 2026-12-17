'use client';

import { Button, Spinner, useToast } from '@k8ordo/ui';
import { useState } from 'react';
import type { FC } from 'react';

import { GitHubIcon } from '@/app/_components/brand-icons/github-icon';
import { authClient } from '@/shared/auth/auth-client';

export const SignInForm: FC = () => {
  const { open } = useToast();
  // social ログインは GitHub への全画面リダイレクト。押下からリダイレクトまでの間が
  // 無反応に見えるため、保留中はボタンを無効化してスピナーを出す。失敗時のみ解除する。
  const [isPending, setIsPending] = useState(false);

  const handleSignIn = () => {
    setIsPending(true);
    void authClient.signIn.social({
      provider: 'github',
      callbackURL: '/',
      fetchOptions: {
        onError: () => {
          setIsPending(false);
          open('error', 'ログインに失敗しました');
        },
      },
    });
  };

  return (
    <Button
      color="base"
      disabled={isPending}
      onClick={handleSignIn}
      startIcon={
        isPending ? (
          <Spinner label="ログイン中" size="sm" />
        ) : (
          <GitHubIcon size="md" />
        )
      }
      variant="solid"
      width="full"
    >
      {isPending ? 'ログイン中…' : 'GitHubでログイン'}
    </Button>
  );
};
