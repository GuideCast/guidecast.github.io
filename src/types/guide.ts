export type ActionType = 'click' | 'type' | 'drag' | 'select' | 'scroll' | 'look';

/**
 * Normalized rectangle coordinates in percentages (0..100) relative to image dimensions.
 * x: left %, y: top %, w: width %, h: height %
 */
export interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Single step within a guide project.
 */
export interface GuideStep {
  id: string;
  screenshotId: string;
  chapterTitle?: string;
  /** Russian name of the section that starts at this step (chapterTitle is the English / single-language name). */
  chapterTitleRu?: string;
  act: ActionType;
  box: BoxRect;
  cursorPos?: { x: number; y: number }; // optional custom cursor percentage (0..100)
  en: string;
  ru: string;
  voiceDraft?: string;
  keepBlur?: boolean; // if true, does not carve out blur for this step in public mode
  /** Text the student can copy (formula, SQL, M code). Shown under the caption with a Copy button. */
  code?: string;
  /** Step-specific blur areas (percent). Shown as movable overlays in the private HTML, burned into the image in the public one. */
  blur?: BoxRect[];
  /** Description of the section that starts at this step (only on steps with a section title). */
  sectionGuide?: SectionGuide;
}

/**
 * Section description shown in the player: overview card, intro at the first step, outro at the last step.
 * All texts are plain text. Empty fields are not shown.
 */
export interface SectionGuide {
  /** Short role label on the overview card, e.g. "Core setup". */
  badgeEn?: string;
  badgeRu?: string;
  /** One line shown above every step of the section after the first one. */
  shortEn?: string;
  shortRu?: string;
  /** What we do in this section. */
  goalEn?: string;
  goalRu?: string;
  /** Why it matters. */
  whyEn?: string;
  whyRu?: string;
  /** What was built (shown on the last step). */
  outroEn?: string;
  outroRu?: string;
  /** What comes next (shown on the last step). */
  nextEn?: string;
  nextRu?: string;
  /** Optional section (appendix, troubleshooting): dashed card, main path ends before it. */
  isAppendix?: boolean;
}

/** One box of the flow strip on the overview screen. */
export interface OverviewFlowNode {
  titleEn: string;
  titleRu?: string;
  subEn?: string;
  subRu?: string;
}

/**
 * Overview screen (table of contents) of the player. "{steps}" in the subtitle becomes the number of steps.
 */
export interface GuideOverview {
  titleEn?: string;
  titleRu?: string;
  subEn?: string;
  subRu?: string;
  flow?: OverviewFlowNode[];
}

/** A bullet of the final screen (HTML allowed: <b>, <i>, <code>). */
export interface EndScreenItem {
  en: string;
  ru?: string;
}

/**
 * Final screen after the last step: what was built and what comes next.
 */
export interface GuideEndScreen {
  titleEn?: string;
  titleRu?: string;
  subEn?: string;
  subRu?: string;
  builtTitleEn?: string;
  builtTitleRu?: string;
  builtItems?: EndScreenItem[];
  nextTitleEn?: string;
  nextTitleRu?: string;
  nextItems?: EndScreenItem[];
  /** Role label of the final card on the overview screen, e.g. "Power BI & DAX". */
  roleEn?: string;
  roleRu?: string;
  /** Extra line on the final card in the HD picture of the overview. */
  tocWhyEn?: string;
  tocWhyRu?: string;
}

/**
 * Screenshot binary asset stored in IndexedDB.
 */
export interface ScreenshotAsset {
  id: string;
  projectId: string;
  filename: string;
  blob: Blob;
  width: number;
  height: number;
  blurBoxes: BoxRect[]; // screenshot-specific blur areas (percentages 0..100)
  maskBoxes: BoxRect[]; // screenshot-specific mask/patch areas (percentages 0..100)
}

/**
 * Guide project root configuration.
 */
export interface GuideProject {
  id: string;
  pageTitle: string;
  titleEn: string;
  titleRu: string;
  subEn: string;
  subRu: string;
  defaultLang: 'en' | 'ru';
  globalBlurBoxes: BoxRect[]; // blur areas applied across all screenshots in this project
  /** Pinned note shown above the steps on every page (HTML allowed). */
  pinnedNoteEn?: string;
  pinnedNoteRu?: string;
  /** Overview screen shown before step 1 (with section descriptions). */
  overview?: GuideOverview;
  /** Final screen after the last step. */
  endScreen?: GuideEndScreen;
  /** Player button and label texts that differ from the defaults (kept from an imported guide). */
  playerLabels?: { en?: Record<string, string>; ru?: Record<string, string> };
  steps: GuideStep[];
  createdAt: number;
  updatedAt: number;
}

/**
 * Legacy formats (from guide-creation-tool / build_guide.py / steps.json)
 * where box is [x0, y0, x1, y1] in pixels relative to display_width (default: 2000).
 */
export interface LegacyStep {
  img: string;
  act: ActionType;
  box: [number, number, number, number]; // [x0, y0, x1, y1]
  en: string;
  ru: string;
  chapter?: string;
  chapter_title?: string;
  cursor_pos?: [number, number];
  voice_draft?: string;
  keep_blur?: boolean;
}

export interface LegacyStepsJson {
  page_title?: string;
  title_en?: string;
  titleRu?: string;
  title_ru?: string;
  sub_en?: string;
  sub_ru?: string;
  default_lang?: 'en' | 'ru';
  display_width?: number; // usually 2000
  steps: LegacyStep[];
  blur?: Record<string, [number, number, number, number][]>;
  mask?: Record<string, [number, number, number, number][]>;
  global_blur?: [number, number, number, number][];
}

/**
 * Format used inside standalone generated HTML (template.html).
 */
export interface StandaloneStep {
  img: string;
  act: ActionType;
  box: [number, number, number, number]; // [x%, y%, w%, h%]
  en: string;
  ru: string;
  chapterTitle?: string;
  chapterTitleRu?: string;
  cursorPos?: [number, number];
  code?: string;
  blur?: [number, number, number, number][]; // [x%, y%, w%, h%]
}

export interface StandaloneMeta {
  title_en?: string;
  title_ru?: string;
  sub_en?: string;
  sub_ru?: string;
  default_lang?: 'en' | 'ru';
  note_en?: string;
  note_ru?: string;
  labels_en?: Record<string, string>;
  labels_ru?: Record<string, string>;
}
