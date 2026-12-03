import React, { useState } from 'react';
import type {
  EndScreenItem,
  GuideEndScreen,
  GuideOverview,
  OverviewFlowNode,
  SectionGuide,
} from '../../types/guide';

const inputCls =
  'w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500';
const labelCls = 'block text-xs font-semibold text-slate-700 dark:text-slate-300';

/** Text area that keeps its own draft and saves on blur (so typing new lines is not disturbed). */
const DraftArea: React.FC<{
  value: string;
  onCommit: (v: string) => void;
  rows?: number;
  placeholder?: string;
  testId?: string;
}> = ({ value, onCommit, rows = 3, placeholder, testId }) => {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  return (
    <textarea
      value={focused ? draft : value}
      rows={rows}
      placeholder={placeholder}
      data-testid={testId}
      onFocus={() => {
        setDraft(value);
        setFocused(true);
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        setFocused(false);
        if (draft !== value) onCommit(draft);
      }}
      className={`${inputCls} font-normal`}
    />
  );
};

/** EN and RU field side by side. */
const Pair: React.FC<{
  label: string;
  en: string | undefined;
  ru: string | undefined;
  onChange: (en: string, ru: string) => void;
  multiline?: boolean;
  isEn: boolean;
  testId?: string;
}> = ({ label, en, ru, onChange, multiline, isEn, testId }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
    {(['en', 'ru'] as const).map((l) => {
      const v = (l === 'en' ? en : ru) || '';
      const set = (nv: string) => (l === 'en' ? onChange(nv, ru || '') : onChange(en || '', nv));
      const caption = `${label} (${l === 'en' ? (isEn ? 'English' : 'англ.') : isEn ? 'Russian' : 'рус.'})`;
      return (
        <label key={l} className={labelCls}>
          {caption}
          {multiline ? (
            <textarea
              value={v}
              rows={2}
              onChange={(e) => set(e.target.value)}
              data-testid={testId ? `${testId}-${l}` : undefined}
              className={`mt-1 ${inputCls} font-normal`}
            />
          ) : (
            <input
              type="text"
              value={v}
              onChange={(e) => set(e.target.value)}
              data-testid={testId ? `${testId}-${l}` : undefined}
              className={`mt-1 ${inputCls} font-normal`}
            />
          )}
        </label>
      );
    })}
  </div>
);

function clean<T extends object>(o: T): T | undefined {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'string' ? v.trim() !== '' : Array.isArray(v) ? v.length > 0 : !!v) out[k] = v;
  }
  return Object.keys(out).length ? (out as T) : undefined;
}

/** Description of one section: goal, why, outro, next, short line, role badge. */
export const SectionGuideFields: React.FC<{
  guide: SectionGuide | undefined;
  isEn: boolean;
  onChange: (g: SectionGuide | undefined) => void;
}> = ({ guide, isEn, onChange }) => {
  const g = guide || {};
  const set = (patch: Partial<SectionGuide>) => onChange(clean({ ...g, ...patch }));
  return (
    <div className="space-y-2 bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700/60" data-testid="section-guide-fields">
      <p className="text-xs text-slate-600 dark:text-slate-400">
        {isEn
          ? 'Shown in the guide: the goal on the first step of the section, the result on the last one, all of it on the Overview screen. Empty fields are not shown.'
          : 'Показывается в гайде: цель на первом шаге раздела, итог на последнем, всё вместе на экране «Обзор». Пустые поля не выводятся.'}
      </p>
      <Pair isEn={isEn} label={isEn ? 'What we do here' : 'Что делаем'} en={g.goalEn} ru={g.goalRu} multiline testId="sg-goal" onChange={(en, ru) => set({ goalEn: en, goalRu: ru })} />
      <Pair isEn={isEn} label={isEn ? 'Why we do it' : 'Зачем это нужно'} en={g.whyEn} ru={g.whyRu} multiline onChange={(en, ru) => set({ whyEn: en, whyRu: ru })} />
      <Pair isEn={isEn} label={isEn ? 'What was built (last step)' : 'Что сделано (последний шаг)'} en={g.outroEn} ru={g.outroRu} multiline onChange={(en, ru) => set({ outroEn: en, outroRu: ru })} />
      <Pair isEn={isEn} label={isEn ? 'Up next (last step)' : 'Что дальше (последний шаг)'} en={g.nextEn} ru={g.nextRu} multiline onChange={(en, ru) => set({ nextEn: en, nextRu: ru })} />
      <Pair isEn={isEn} label={isEn ? 'One line above each step' : 'Строка над каждым шагом'} en={g.shortEn} ru={g.shortRu} onChange={(en, ru) => set({ shortEn: en, shortRu: ru })} />
      <Pair isEn={isEn} label={isEn ? 'Label on the Overview card' : 'Метка на карточке обзора'} en={g.badgeEn} ru={g.badgeRu} onChange={(en, ru) => set({ badgeEn: en, badgeRu: ru })} />
      <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
        <input type="checkbox" checked={!!g.isAppendix} onChange={(e) => set({ isAppendix: e.target.checked || undefined })} />
        {isEn
          ? 'Optional section (appendix): the main path ends before it'
          : 'Дополнительный раздел (приложение): основной путь заканчивается перед ним'}
      </label>
    </div>
  );
};

// ---- Overview and final screen ----

const flowToText = (flow: OverviewFlowNode[] | undefined, l: 'en' | 'ru') =>
  (flow || [])
    .map((n) => {
      const t = l === 'en' ? n.titleEn : n.titleRu || n.titleEn;
      const s = l === 'en' ? n.subEn : n.subRu || n.subEn;
      return s ? `${t} | ${s}` : t;
    })
    .join('\n');

function textToFlow(enText: string, ruText: string): OverviewFlowNode[] | undefined {
  const split = (t: string) =>
    t.split(/\r?\n/).map((x) => x.trim()).filter(Boolean).map((x) => {
      const k = x.indexOf('|');
      return k < 0 ? [x, ''] : [x.slice(0, k).trim(), x.slice(k + 1).trim()];
    });
  const en = split(enText);
  const ru = split(ruText);
  const n = Math.max(en.length, ru.length);
  const out: OverviewFlowNode[] = [];
  for (let i = 0; i < n; i++) {
    const e = en[i] || ru[i];
    const r = ru[i];
    out.push({ titleEn: e[0], subEn: e[1] || undefined, titleRu: r ? r[0] : undefined, subRu: r ? r[1] || undefined : undefined });
  }
  return out.length ? out : undefined;
}

const itemsToText = (items: EndScreenItem[] | undefined, l: 'en' | 'ru') =>
  (items || []).map((it) => (l === 'en' ? it.en : it.ru || '')).join('\n');

function textToItems(enText: string, ruText: string): EndScreenItem[] | undefined {
  const en = enText.split(/\r?\n/).map((x) => x.trim());
  const ru = ruText.split(/\r?\n/).map((x) => x.trim());
  const n = Math.max(en.length, ru.length);
  const out: EndScreenItem[] = [];
  for (let i = 0; i < n; i++) {
    if (!en[i] && !ru[i]) continue;
    out.push({ en: en[i] || ru[i], ru: ru[i] || undefined });
  }
  return out.length ? out : undefined;
}

export const OverviewEndEditor: React.FC<{
  overview: GuideOverview | undefined;
  endScreen: GuideEndScreen | undefined;
  isEn: boolean;
  onChange: (patch: { overview?: GuideOverview; endScreen?: GuideEndScreen }) => void;
}> = ({ overview, endScreen, isEn, onChange }) => {
  const o = overview || {};
  const e = endScreen || {};
  const setO = (patch: Partial<GuideOverview>) => onChange({ overview: clean({ ...o, ...patch }), endScreen });
  const setE = (patch: Partial<GuideEndScreen>) => onChange({ overview, endScreen: clean({ ...e, ...patch }) });
  const listHint = isEn ? 'One item per line. <b>bold</b> and <code>code</code> work.' : 'Один пункт на строку. Работают <b>жирный</b> и <code>код</code>.';
  return (
    <div className="space-y-4" data-testid="overview-end-editor">
      <div className="space-y-2">
        <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100">{isEn ? 'Overview screen (before step 1)' : 'Экран «Обзор» (перед шагом 1)'}</h4>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {isEn
            ? 'The Overview opens first when any section has a description or this screen has a title. {steps} becomes the number of steps.'
            : 'Обзор открывается первым, если у какого-то раздела есть описание или здесь заполнен заголовок. {steps} заменяется числом шагов.'}
        </p>
        <Pair isEn={isEn} label={isEn ? 'Title' : 'Заголовок'} en={o.titleEn} ru={o.titleRu} testId="ov-title" onChange={(en, ru) => setO({ titleEn: en, titleRu: ru })} />
        <Pair isEn={isEn} label={isEn ? 'Subtitle' : 'Подзаголовок'} en={o.subEn} ru={o.subRu} multiline onChange={(en, ru) => setO({ subEn: en, subRu: ru })} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {(['en', 'ru'] as const).map((l) => (
            <label key={l} className={labelCls}>
              {isEn ? 'Flow boxes, one per line: "Title | small text"' : 'Схема, по блоку на строку: «Название | мелкий текст»'} ({l.toUpperCase()})
              <DraftArea
                value={flowToText(o.flow, l)}
                onCommit={(v) => setO({ flow: textToFlow(l === 'en' ? v : flowToText(o.flow, 'en'), l === 'ru' ? v : flowToText(o.flow, 'ru')) })}
              />
            </label>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100">{isEn ? 'Final screen (after the last step)' : 'Финальный экран (после последнего шага)'}</h4>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {isEn ? 'Shown when the title or a list is filled in.' : 'Появляется, если заполнен заголовок или список.'}
        </p>
        <Pair isEn={isEn} label={isEn ? 'Title' : 'Заголовок'} en={e.titleEn} ru={e.titleRu} testId="end-title" onChange={(en, ru) => setE({ titleEn: en, titleRu: ru })} />
        <Pair isEn={isEn} label={isEn ? 'Subtitle' : 'Подзаголовок'} en={e.subEn} ru={e.subRu} multiline onChange={(en, ru) => setE({ subEn: en, subRu: ru })} />
        <Pair isEn={isEn} label={isEn ? 'Heading of "what was built"' : 'Заголовок «что сделано»'} en={e.builtTitleEn} ru={e.builtTitleRu} onChange={(en, ru) => setE({ builtTitleEn: en, builtTitleRu: ru })} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {(['en', 'ru'] as const).map((l) => (
            <label key={l} className={labelCls}>
              {isEn ? 'What was built' : 'Что сделано'} ({l.toUpperCase()})
              <DraftArea
                rows={4}
                placeholder={listHint}
                value={itemsToText(e.builtItems, l)}
                onCommit={(v) => setE({ builtItems: textToItems(l === 'en' ? v : itemsToText(e.builtItems, 'en'), l === 'ru' ? v : itemsToText(e.builtItems, 'ru')) })}
              />
            </label>
          ))}
        </div>
        <Pair isEn={isEn} label={isEn ? 'Heading of "what comes next"' : 'Заголовок «что дальше»'} en={e.nextTitleEn} ru={e.nextTitleRu} onChange={(en, ru) => setE({ nextTitleEn: en, nextTitleRu: ru })} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {(['en', 'ru'] as const).map((l) => (
            <label key={l} className={labelCls}>
              {isEn ? 'What comes next' : 'Что дальше'} ({l.toUpperCase()})
              <DraftArea
                rows={4}
                placeholder={listHint}
                value={itemsToText(e.nextItems, l)}
                onCommit={(v) => setE({ nextItems: textToItems(l === 'en' ? v : itemsToText(e.nextItems, 'en'), l === 'ru' ? v : itemsToText(e.nextItems, 'ru')) })}
              />
            </label>
          ))}
        </div>
        <Pair isEn={isEn} label={isEn ? 'Label on the final Overview card' : 'Метка финальной карточки обзора'} en={e.roleEn} ru={e.roleRu} onChange={(en, ru) => setE({ roleEn: en, roleRu: ru })} />
      </div>
    </div>
  );
};
