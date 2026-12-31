import { Heading, Stack } from '@k8ordo/ui';
import type { ComponentProps, FC } from 'react';

import { JsonLd } from '@/components/site/json-ld/json-ld';
import { talkEventsJsonLd } from '@/features/talks/interface/json-ld';

import { TalkCard } from '../talk-card/talk-card';

import styles from './talks-index.module.css';

type Talk = Omit<ComponentProps<typeof TalkCard>, 'headingType'> & {
  id: number;
};

export const TalksIndex: FC<{ talks: readonly Talk[] }> = ({ talks }) => (
  <div className={styles.root}>
    <Stack gap="lg">
      <Heading level="h2">Talks</Heading>
      <Stack gap="md">
        <JsonLd data={talkEventsJsonLd(talks)} />
        {talks.map((talk) => (
          <TalkCard headingType="h3" key={talk.id} {...talk} />
        ))}
      </Stack>
    </Stack>
  </div>
);
