'use client';

import { useForm } from '@k8ordo/form';
import type { FormState } from '@k8ordo/form';
import {
  Anchor,
  Button,
  Dialog,
  FormControl,
  IconButton,
  Textarea,
  useToast,
} from '@k8ordo/ui';
import { SendIcon } from '@k8ordo/ui/icons';
import { useActionState, useRef } from 'react';
import type { FC } from 'react';

import { publicApi } from '@/shared/api/public-api';

import type { PreparedContactForm } from './contact-fields';

import styles from './contact-to-me.module.css';

const FAILED_MESSAGE =
  'お問い合わせの送信に失敗しました。しばらくしてから再度お試しください。';

export const ContactToMe: FC<{ prepared: PreparedContactForm }> = ({
  prepared,
}) => {
  const { open: onToastOpen } = useToast();
  const dialogRef = useRef<HTMLDialogElement>(null);

  // static mode には Server Action が無いので、送信はブラウザから api を呼ぶ。入力の検証は useForm が
  // 送信の前に済ませ、ここに届くのは通った値だけ。送れなかったときは、打った本文を values で返して残す
  const handleAction = async (
    _prevState: FormState,
    formData: FormData,
  ): Promise<FormState> => {
    const value = formData.get('message');
    const message = typeof value === 'string' ? value : '';
    try {
      const res = await publicApi.public.inquiries.$post({
        json: { message },
      });
      if (res.ok) {
        onToastOpen('success', 'お問い合わせの送信に成功しました');
        dialogRef.current?.close();
        return {};
      }
    } catch {
      // 下で失敗の文言を返す
    }
    // 送っているあいだに閉じていると、フォームに出す文言は見えない
    if (dialogRef.current?.open !== true) {
      onToastOpen('error', FAILED_MESSAGE);
    }
    return {
      errors: { message: FAILED_MESSAGE },
      values: { message },
      token: crypto.randomUUID(),
    };
  };

  const [state, formAction] = useActionState(handleAction, {});
  const form = useForm(prepared, { state });
  const { message } = form.fields;

  return (
    <Dialog
      ref={dialogRef}
      renderTrigger={(trigger) => (
        <IconButton {...trigger} label="お問い合わせ">
          <SendIcon size="lg" />
        </IconButton>
      )}
      title="お問い合わせ"
    >
      <form {...form.props} action={formAction} className={styles.form}>
        <FormControl
          errorText={message.error}
          helpText="255文字以内で入力してください"
          label="不具合やご要望をご記入ください"
          renderInput={(props) => (
            <Textarea {...props} {...message.props} rows={5} />
          )}
        />
        <p className={styles.issueNote}>
          <Anchor href="https://github.com/k35o/k8o/issues/new" openInNewTab>
            GitHub&nbsp;Issue
          </Anchor>
          からのお問い合わせもお待ちしております。
        </p>
        <div className={styles.submit}>
          <Button type="submit" width="full">
            送信
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
