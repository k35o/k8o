import { field } from '@k8ordo/field';
import { defineForm } from '@k8ordo/form';
import type { PreparedForm } from '@k8ordo/form';
import { prepareForm } from '@k8ordo/form/server';

const MAX_MESSAGE_LENGTH = 255;

// api の /public/inquiries が受け取る形と同じ長さの決まり
const contactForm = defineForm({
  fields: {
    message: field.string({
      required: true,
      maxLength: MAX_MESSAGE_LENGTH,
      messages: {
        valueMissing: 'お問い合わせの内容を入力してください',
        tooLong: `${MAX_MESSAGE_LENGTH.toString()}文字を超えています`,
      },
    }),
  },
});

export const preparedContactForm = prepareForm(contactForm);

export type PreparedContactForm = PreparedForm<typeof contactForm>;
