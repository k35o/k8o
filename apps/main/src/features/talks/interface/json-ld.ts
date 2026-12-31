import { PERSON } from '@/shared/site/json-ld';
import type { JsonLdObject } from '@/shared/site/json-ld';

type TalkEventInput = {
  title: string;
  eventName: string;
  eventUrl: string;
  eventDate: string;
  eventLocation: string | null;
};

export function talkEventsJsonLd(
  talks: readonly TalkEventInput[],
): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: talks.map((talk, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Event',
        name: talk.title,
        startDate: talk.eventDate,
        url: talk.eventUrl,
        location:
          talk.eventLocation === null
            ? undefined
            : { '@type': 'Place', name: talk.eventLocation },
        organizer: {
          '@type': 'Organization',
          name: talk.eventName,
          url: talk.eventUrl,
        },
        performer: PERSON,
      },
    })),
  };
}
