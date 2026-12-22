import type { ReactNode } from 'react';
import { Fragment } from 'react';

import styles from './temporal-objects.module.css';

const CalendarPage = ({ head, body }: { head: string; body: string }) => (
  <span className={styles.calendar}>
    <span className={styles.calendarHead}>{head}</span>
    <span className={styles.calendarBody}>{body}</span>
  </span>
);

const DayPage = () => <CalendarPage body="20" head="2026年12月" />;

const Clock = ({ hour }: { hour: number }) => (
  <span className={styles.labeled}>
    <svg aria-hidden="true" className={styles.icon} viewBox="0 0 44 44">
      <circle cx="22" cy="22" r="20" />
      <path d="M22 5v3M22 36v3M5 22h3M36 22h3" />
      <path className={styles.hands} d="M22 22V11" />
      <path
        className={styles.hands}
        d="M22 22v-8"
        transform={`rotate(${hour * 30} 22 22)`}
      />
    </svg>
    {hour}時
  </span>
);

const Globe = () => (
  <svg className={styles.icon} viewBox="0 0 44 44">
    <circle cx="22" cy="22" r="20" />
    <ellipse cx="22" cy="22" rx="9" ry="20" />
    <path d="M2 22h40M5 12h34M5 32h34" />
  </svg>
);

const Place = ({ name }: { name: string }) => (
  <span className={styles.labeled}>
    <svg aria-hidden="true" className={styles.pin} viewBox="0 0 24 24">
      <path d="M12 22c5-6 7-9.500 7-13a7 7 0 0 0-14 0c0 3.500 2 7 7 13Z" />
      <circle cx="12" cy="9" r="2.500" />
    </svg>
    {name}
  </span>
);

type Cell = {
  row: number;
  column: string;
};

type CardProps = Cell & {
  name: string;
  description: string;
  tone: 'exact' | 'plain' | 'length';
  children: ReactNode;
};

const Card = ({
  row,
  column,
  name,
  description,
  tone,
  children,
}: CardProps) => (
  <div
    className={styles.card}
    data-tone={tone}
    style={{ gridRow: row, gridColumn: column }}
  >
    <p className={styles.text}>
      <span className={styles.name}>
        {/* 狭い箱では、PlainYearとMonthのように単語の切れ目で折り返す */}
        {name.split(/(?=[A-Z])/u).map((word) => (
          <Fragment key={word}>
            {word}
            <wbr />
          </Fragment>
        ))}
      </span>
      <span className={styles.description}>{description}</span>
    </p>
    <span aria-hidden="true" className={styles.picture}>
      {children}
    </span>
  </div>
);

type ArrowTone = 'zone' | 'part';

const Arrow = ({
  row,
  column,
  to,
  tone,
}: Cell & { to: 'up' | 'down'; tone: ArrowTone }) => (
  <svg
    aria-hidden="true"
    className={styles.arrow}
    data-to={to}
    data-tone={tone}
    style={{ gridRow: row, gridColumn: column }}
    viewBox="0 0 12 32"
  >
    <path d="M6 1v29M1 25l5 5 5-5" />
  </svg>
);

const ArrowLabel = ({
  row,
  column,
  tone,
  children,
}: Cell & { tone: ArrowTone; children: string }) => (
  <p
    className={styles.arrowLabel}
    data-tone={tone}
    style={{ gridRow: row, gridColumn: column }}
  >
    {children}
  </p>
);

export const TemporalObjects = (): ReactNode => (
  <figure
    aria-label="Temporalの8つのオブジェクトの関係"
    className={styles.root}
  >
    <div className={styles.map}>
      <Card
        column="1 / -1"
        row={1}
        description="タイムゾーンを持つ日時"
        name="ZonedDateTime"
        tone="exact"
      >
        <DayPage />
        <Clock hour={9} />
        <Place name="東京" />
      </Card>
      <Arrow column="1 / 3" row={2} to="up" tone="zone" />
      <Arrow column="3 / -1" row={2} to="up" tone="zone" />
      <ArrowLabel column="1 / 6" row={2} tone="zone">
        タイムゾーンを渡す
      </ArrowLabel>
      <Card
        column="1 / 3"
        row={3}
        description="世界共通の時点"
        name="Instant"
        tone="exact"
      >
        <Globe />
      </Card>
      <Card
        column="3 / -1"
        row={3}
        description="日付と時刻"
        name="PlainDateTime"
        tone="plain"
      >
        <DayPage />
        <Clock hour={9} />
      </Card>
      <Arrow column="3 / 5" row={4} to="down" tone="part" />
      <Arrow column="5 / -1" row={4} to="down" tone="part" />
      <ArrowLabel column="3 / -1" row={4} tone="part">
        取り出す
      </ArrowLabel>
      <Card
        column="1 / 5"
        row={5}
        description="日付"
        name="PlainDate"
        tone="plain"
      >
        <DayPage />
      </Card>
      <Card
        column="5 / -1"
        row={5}
        description="時刻"
        name="PlainTime"
        tone="plain"
      >
        <Clock hour={9} />
      </Card>
      <Arrow column="1 / 3" row={6} to="down" tone="part" />
      <Arrow column="3 / 5" row={6} to="down" tone="part" />
      <ArrowLabel column="1 / 5" row={6} tone="part">
        取り出す
      </ArrowLabel>
      <Card
        column="1 / 3"
        row={7}
        description="年と月"
        name="PlainYearMonth"
        tone="plain"
      >
        <CalendarPage body="12月" head="2026年" />
      </Card>
      <Card
        column="3 / 5"
        row={7}
        description="月と日"
        name="PlainMonthDay"
        tone="plain"
      >
        <CalendarPage body="20" head="12月" />
      </Card>
      <Card
        column="1 / -1"
        row={8}
        description="2つの値の間の長さ"
        name="Duration"
        tone="length"
      >
        <DayPage />
        <span className={styles.length}>12日</span>
        <CalendarPage body="1" head="2027年1月" />
      </Card>
    </div>
  </figure>
);

type CityProps = {
  column: string;
  name: string;
  month: string;
  day: string;
  hour: number;
};

const City = ({ column, name, month, day, hour }: CityProps) => (
  <div className={styles.card} style={{ gridRow: 3, gridColumn: column }}>
    <Place name={name} />
    <span className={styles.picture}>
      <CalendarPage body={day} head={month} />
      <Clock hour={hour} />
    </span>
  </div>
);

type ComparisonProps = {
  source: ReactNode;
  newYork: Pick<CityProps, 'month' | 'day' | 'hour'>;
  result: string;
};

const Comparison = ({ source, newYork, result }: ComparisonProps) => (
  <div className={styles.comparison}>
    {source}
    <Arrow column="1" row={2} to="down" tone="zone" />
    <Arrow column="2" row={2} to="down" tone="zone" />
    <ArrowLabel column="1 / -1" row={2} tone="zone">
      タイムゾーンを渡す
    </ArrowLabel>
    <City column="1" day="1" hour={0} month="2027年1月" name="東京" />
    <City column="2" name="ニューヨーク" {...newYork} />
    <p className={styles.result}>{result}</p>
  </div>
);

export const PlainDateTimeAndInstant = (): ReactNode => (
  <figure
    aria-label="PlainDateTimeとInstantにタイムゾーンを渡した結果の違い"
    className={styles.root}
  >
    <div className={styles.comparisons}>
      <Comparison
        newYork={{ month: '2027年1月', day: '1', hour: 0 }}
        result="時計は同じ、時点は14時間違う"
        source={
          <Card
            column="1 / -1"
            row={1}
            description="元日の0時"
            name="PlainDateTime"
            tone="plain"
          >
            <CalendarPage body="1" head="2027年1月" />
            <Clock hour={0} />
          </Card>
        }
      />
      <Comparison
        newYork={{ month: '2026年12月', day: '31', hour: 10 }}
        result="時計は違う、時点は同じ"
        source={
          <Card
            column="1 / -1"
            row={1}
            description="東京で年が明ける時点"
            name="Instant"
            tone="exact"
          >
            <Globe />
          </Card>
        }
      />
    </div>
  </figure>
);
