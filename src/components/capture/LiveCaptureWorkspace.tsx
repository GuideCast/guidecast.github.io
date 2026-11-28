import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Scissors,
  Plus,
  Check,
  X,
  ExternalLink,
  Trash2,
  Upload,
  Eye,
  Shield,
  MousePointer,
  Type,
  ListFilter,
  Move,
  Maximize2,
  Minus,
  ArrowDown,
  Sparkles,
  Layers,
  Square,
  RefreshCw,
  CheckCircle2,
  Monitor,
  Radio,
  RotateCcw,
  Save,
} from 'lucide-react';
import type { BoxRect, GuideProject, GuideStep, ScreenshotAsset, ActionType } from '../../types/guide';
import { addScreenshot, deleteScreenshot, updateProject, updateScreenshot, generateId } from '../../db/database';
import { saveBackup, getBackupState } from '../../services/backupService';
import {
  InteractiveBoxEditor,
  computeDefaultCursorPos,
} from '../common/InteractiveBoxEditor';
import {
  VoiceDictationController,
  isSpeechRecognitionSupported,
  ACTION_PRESETS,
  type ParsedVoiceStep,
} from '../../services/speechService';
import {
  isPipSupported,
  isPipOpen,
  openPipWindow,
  closePipWindow,
  onPipClose,
} from '../../services/pipRecorderService';

export interface LiveCaptureWorkspaceProps {
  project: GuideProject;
  screenshots: ScreenshotAsset[];
  onProjectUpdated: () => Promise<void>;
  onOpenEditorStep?: (stepId: string) => void;
  uiLang?: 'en' | 'ru';
  isDarkMode?: boolean;
}

type DrawMode = 'shoot' | 'add_step_same_frame' | 'blur';
type PipViewMode = 'live' | 'frozen';

const ACTION_DEFAULTS: Record<'en' | 'ru', Record<ActionType, { prefix: string; placeholder: string; label: string }>> = {
  en: {
    click: { prefix: 'Click ', placeholder: 'Click the specified area', label: 'Click' },
    type: { prefix: 'Type ', placeholder: 'Type the required value', label: 'Type' },
    select: { prefix: 'Select ', placeholder: 'Select the desired option', label: 'Select' },
    look: { prefix: 'Notice ', placeholder: 'Pay attention to the highlighted area', label: 'Notice' },
    scroll: { prefix: 'Scroll to ', placeholder: 'Scroll down the page', label: 'Scroll' },
    drag: { prefix: 'Drag ', placeholder: 'Drag the item', label: 'Drag' },
  },
  ru: {
    click: { prefix: 'Нажмите ', placeholder: 'Нажмите на указанную область', label: 'Нажмите' },
    type: { prefix: 'Введите ', placeholder: 'Введите требуемое значение', label: 'Введите' },
    select: { prefix: 'Выберите ', placeholder: 'Выберите нужный пункт', label: 'Выберите' },
    look: { prefix: 'Обратите внимание на ', placeholder: 'Обратите внимание на указанную область', label: 'Внимание' },
    scroll: { prefix: 'Прокрутите к ', placeholder: 'Прокрутите страницу', label: 'Прокрутка' },
    drag: { prefix: 'Перетащите ', placeholder: 'Перетащите элемент', label: 'Перетащите' },
  },
};

const translations = {
  en: {
    flow1Title: 'Start recording',
    flow1Desc: 'Chrome asks which tab to record: pick the tab with your program and click Share. Chrome takes you there, and a small floating recorder opens on top.',
    startRecording: 'Start recording',
    recorderWaiting: 'Choose the tab to record',
    flowSharing: 'Recording',
    showRecorder: 'Show floating recorder',
    flowNoPip: 'This browser cannot float a window over other tabs, so the recorder opens on this page.',
    flow2Title: 'Snap each step',
    flow2Desc: 'In the floating recorder, drag over the button you are about to click. Each snap is one step. Then type or dictate the caption.',
    flow2Badge: 'Drag over a button = one step',
    chooseTabTitle: 'Which tab do you want to record?',
    chooseTabDesc: 'Pick the Chrome tab with your program, not this guide tool. Chrome switches to it and this recorder stays on top.',
    chooseTabBtn: 'Choose the tab to record',
    recorderNextMsg: 'Recording started. Click Show floating recorder, then open your program tab.',
    resizeHint: 'Too small? Drag the window edge or corner to make it bigger.',
    switchHint: 'Recording started. If Chrome did not open your program, click its tab now. This recorder stays on top.',
    orPasteImages: 'Or paste screenshots (Ctrl+V) or upload image files at any time.',
    previewIdle: 'The live picture of your program appears here after you start recording.',
    voiceTip: 'Dictate step captions by voice',
    langTip: 'Switch interface and dictation language',
    startCapture: 'Start Screen Capture',
    stopCapture: 'Stop Capture',
    changeSource: 'Record a different tab',
    popOutPip: 'Pop Out Floating Recorder',
    popOutPipActive: 'Floating Recorder Is Open',
    popOutPipTip: 'Opens an always-on-top mini window that floats over your target web app',
    headerTip: 'Tip: Choose "Browser Tab" or "Window" in the prompt to avoid a mirror loop.',
    voice: 'Voice',
    listening: 'Listening...',
    voiceNotSupported: 'Speech recognition is not supported in this browser.',
    voicePrompt: 'Say: "Click Export button" or "Type admin"',
    voiceHeard: 'Voice: ',
    uploadImage: 'Upload Image / Ctrl+V',
    stepsCount: 'Steps: ',
    liveBadge: 'LIVE',
    waitingBadge: 'STANDBY',
    screenLive: 'Screen Live',
    captureWaiting: 'Capture Standby',

    // Modes & actions
    selectionMode: 'Selection Mode:',
    modeShoot: 'Drag = Snap Step',
    modeTarget: 'Move/Resize Target Box',
    modeSameFrame: 'Step on Same Frame',
    modeBlur: 'Blur Private Area',
    drawBlurBox: '+ Draw Blur Box',
    undoBlur: 'Undo Blur',
    clearBlurs: 'Clear Blurs',
    blursCount: '{n} blurs',
    snapFullFrame: 'Snap Full Frame',
    snapAndDraw: 'Snap Frame & Draw Box',
    snapAndHighlight: 'Snap & Highlight Button',
    saveAndNext: 'Save Step & Capture Next →',
    finishAndEdit: 'Finish & Edit Guide ({n})',
    backToLive: 'Back to Live Stream for Next Step',
    stepCapturedTitle: 'Step #{n} Captured!',
    boxEditorHint: 'Drag red box to move, pull handles to resize, or drag ↖ pointer away from text.',
    refineBoxHint: 'Drag on image to redraw/refine button highlight box',
    livePreviewHint: 'Drag mouse across any button to Snap & Highlight',

    // Remote PiP controls
    actionType: 'Action Type',
    instruction: 'Instruction',
    instructionPlaceholder: 'Instruction (e.g. Click Export button)...',
    stepDone: '✓ Done (Continue Capturing)',
    openInEditor: 'Open in Step Editor',
    deleteStep: 'Delete this step',
    autoModeActive: 'Live Auto Mode Active',
    closeRemote: 'Close remote window',
    collapseRemote: 'Minimize to a small bar (bottom right)',
    expandRemote: 'Expand the recorder',
    hideRemote: 'Hide mini remote',
    finishCapture: 'Stop Capture',
    nextStepBtn: 'Back to Live Stream for Next Step',
    anotherStepOnFrame: 'Step on Same Frame',
    frozenModeBadge: 'FROZEN STEP',
    liveModeBadge: 'LIVE STREAM',

    // Feedback messages
    captureStartedMsg: 'Screen capture started. Drag over any button to create a step!',
    captureStoppedMsg: 'Screen capture stopped',
    captureErrorMsg: 'Failed to start screen capture',
    noFrameForBlur: 'No captured frame to apply blur to',
    blurApplied: 'Private area blurred (Blur)',
    blurRemoved: 'Blur removed',
    blursCleared: 'All blurs on this frame cleared',
    firstSnapAFrame: 'Snap a frame first',
    stepAddedSameFrame: 'Step #{n} added to this frame!',
    stepCapturedMsg: 'Frame captured & Step #{n} created! Drag on image to refine box if needed.',
    boxUpdatedMsg: 'Highlight box updated!',
    fullFrameCapturedMsg: 'Full frame saved (Step #{n})',
    stepDeletedMsg: 'Step deleted',
    discardStep: 'Discard this step',
    undoLastStep: 'Undo last step',
    undoLastStepMsg: 'Last step removed. Steps left: {n}',
    backupSave: 'Save backup',
    backupSaveTitle: 'Save the whole project to a file on your computer (autosave keeps it up to date after the first save)',
    backupNever: 'Not saved to a file yet',
    backupAt: 'Saved {t}',
    backupAutoAt: 'Autosaved {t}',
    backupLocked: 'Autosave paused: press Save once',
    backupSavedMsg: 'Backup saved to a file',
    backupDownloadMsg: 'Backup downloaded (this browser cannot autosave to a file)',
    backupFailMsg: 'Could not save the backup',
    backupHintMsg: 'Press "Save backup" once to turn on autosave to a file',
    quickCapture: 'Capture Screen',
    quickNext: 'Next Step',
    quickReset: 'Reset last',
    quickResetTitle: 'Remove the last captured screenshot (e.g. after a double click)',
    importedFromClipboard: 'Image imported from clipboard/file (Step #{n})',
    importError: 'Error importing image',
    quickComment: 'Quick Step Details',
    stepEmptyPromptTitle: 'Snap a Step on Screen',
    stepEmptyPromptDesc: 'Drag your mouse directly over any button on the video preview, or click Snap Frame. Your step will be captured instantly.',
    tipDrag: '1. Click and drag over the button to highlight it',
    tipClick: '2. Or just click once for a quick box',
    tipVoice: '3. Dictate instructions with zero AI delay',
    timelineTitle: 'Steps',
    noStepsYet: 'No steps captured yet. Start capture and snap your first step above!',
    photoStep: 'Shot #',
    pipFallbackMsg: 'Document Picture-in-Picture is not supported in this browser. Opened floating remote on page instead.',
  },
  ru: {
    flow1Title: 'Начните запись',
    flow1Desc: 'Chrome спросит, какую вкладку записывать: выберите вкладку с программой и нажмите «Поделиться». Chrome перейдёт туда, и сверху откроется маленький плавающий пульт.',
    startRecording: 'Начать запись',
    recorderWaiting: 'Выбрать вкладку для записи',
    flowSharing: 'Идёт запись',
    showRecorder: 'Показать плавающий пульт',
    flowNoPip: 'Этот браузер не умеет показывать окно поверх других вкладок, поэтому пульт откроется на этой странице.',
    flow2Title: 'Снимайте каждый шаг',
    flow2Desc: 'В плавающем пульте обведите мышью кнопку, на которую сейчас нажмёте. Каждый снимок это один шаг. Потом напишите или надиктуйте подпись.',
    flow2Badge: 'Обвели кнопку = один шаг',
    chooseTabTitle: 'Какую вкладку записывать?',
    chooseTabDesc: 'Выберите вкладку Chrome с вашей программой, а не этот редактор гайдов. Chrome перейдёт на неё, а пульт останется поверх.',
    chooseTabBtn: 'Выбрать вкладку для записи',
    recorderNextMsg: 'Запись началась. Нажмите «Показать плавающий пульт», затем откройте вкладку с программой.',
    resizeHint: 'Мелко? Потяните за край или угол окна, чтобы увеличить.',
    switchHint: 'Запись началась. Если Chrome не открыл вашу программу сам, нажмите на её вкладку. Пульт останется поверх.',
    orPasteImages: 'Или вставляйте скриншоты (Ctrl+V) и загружайте картинки в любой момент.',
    previewIdle: 'Живая картинка вашей программы появится здесь, когда вы начнёте запись.',
    voiceTip: 'Диктовать подписи шагов голосом',
    langTip: 'Переключить язык интерфейса и диктовки',
    startCapture: 'Начать захват экрана',
    stopCapture: 'Остановить захват',
    changeSource: 'Записать другую вкладку',
    popOutPip: 'Открыть плавающий пульт',
    popOutPipActive: 'Плавающий пульт открыт',
    popOutPipTip: 'Открывает окно поверх всех вкладок браузера и программ',
    headerTip: 'Совет: выберите «Вкладка» или «Окно», чтобы избежать эффекта зеркала.',
    voice: 'Голос',
    listening: 'Слушаю...',
    voiceNotSupported: 'Голосовой ввод не поддерживается в этом браузере.',
    voicePrompt: 'Скажите: «Нажмите Создать отчет» или «Введите admin»',
    voiceHeard: 'Голос: ',
    uploadImage: 'Загрузить фото / Ctrl+V',
    stepsCount: 'Шагов: ',
    liveBadge: 'LIVE',
    waitingBadge: 'ОЖИДАНИЕ',
    screenLive: 'Экран в эфире',
    captureWaiting: 'Захват ожидает',

    // Modes & actions
    selectionMode: 'Режим выделения:',
    modeShoot: 'Выделил = Снял шаг',
    modeTarget: 'Рамка шага',
    modeSameFrame: 'Шаг на этот же кадр',
    modeBlur: 'Замазать (Blur)',
    drawBlurBox: '+ Нарисовать Blur',
    undoBlur: 'Отменить блюр',
    clearBlurs: 'Очистить блюры',
    blursCount: '{n} блюр(ов)',
    snapFullFrame: 'Снять весь кадр',
    snapAndDraw: 'Снять кадр и выделить',
    snapAndHighlight: 'Снять кадр и выделить кнопку',
    saveAndNext: 'Сохранить шаг и снять следующий →',
    finishAndEdit: 'Завершить и открыть Редактор ({n})',
    backToLive: 'Вернуться к эфиру для следующего шага',
    stepCapturedTitle: 'Шаг #{n} сохранён!',
    boxEditorHint: 'Тяните рамку для сдвига, за края, для размера, или сдвиньте ↖ курсор, чтобы не закрывать буквы.',
    refineBoxHint: 'Обведите кнопку заново для уточнения рамки',
    livePreviewHint: 'Выделите область на превью для шага',

    // Remote PiP controls
    actionType: 'Тип действия',
    instruction: 'Инструкция',
    instructionPlaceholder: 'Инструкция (например: Нажмите кнопку Экспорт)...',
    stepDone: '✓ Готово (Продолжить съёмку)',
    openInEditor: 'Редактор шага',
    deleteStep: 'Удалить этот шаг',
    autoModeActive: 'Авто-режим активен',
    closeRemote: 'Закрыть плавающее окно',
    collapseRemote: 'Свернуть в маленькую панель (справа внизу)',
    expandRemote: 'Развернуть пульт',
    hideRemote: 'Скрыть мини-пульт',
    finishCapture: 'Завершить',
    nextStepBtn: 'Вернуться к эфиру для следующего шага',
    anotherStepOnFrame: 'Шаг на тот же кадр',
    frozenModeBadge: 'ЗАМОРОЖЕН ШАГ',
    liveModeBadge: 'ЭФИР',

    // Feedback messages
    captureStartedMsg: 'Захват экрана запущен. Выделяйте область для создания шага!',
    captureStoppedMsg: 'Захват экрана остановлен',
    captureErrorMsg: 'Не удалось запустить захват экрана.',
    noFrameForBlur: 'Нет отснятого кадра для применения замазывания',
    blurApplied: 'Приватная зона замазана (Blur)',
    blurRemoved: 'Блюр удален',
    blursCleared: 'Все блюры на этом кадре очищены',
    firstSnapAFrame: 'Сначала снимите кадр',
    stepAddedSameFrame: 'Шаг #{n} добавлен на этот же кадр!',
    stepCapturedMsg: 'Кадр снят и создан шаг #{n}! Уточните рамку при необходимости.',
    boxUpdatedMsg: 'Рамка шага обновлена!',
    fullFrameCapturedMsg: 'Полный кадр сохранён (Шаг #{n})',
    stepDeletedMsg: 'Шаг удален',
    discardStep: 'Отменить этот шаг',
    undoLastStep: 'Убрать последний шаг',
    undoLastStepMsg: 'Последний шаг убран. Осталось шагов: {n}',
    backupSave: 'Сохранить копию',
    backupSaveTitle: 'Сохранить весь проект в файл на компьютере (после первого сохранения автосохранение обновляет его само)',
    backupNever: 'В файл ещё не сохранено',
    backupAt: 'Сохранено {t}',
    backupAutoAt: 'Автосохранено {t}',
    backupLocked: 'Автосохранение на паузе: нажмите «Сохранить» один раз',
    backupSavedMsg: 'Копия сохранена в файл',
    backupDownloadMsg: 'Копия скачана (этот браузер не умеет автосохранять в файл)',
    backupFailMsg: 'Не удалось сохранить копию',
    backupHintMsg: 'Нажмите «Сохранить копию» один раз, чтобы включить автосохранение в файл',
    quickCapture: 'Снять экран',
    quickNext: 'Следующий шаг',
    quickReset: 'Сбросить',
    quickResetTitle: 'Убрать последний снимок (например, после случайного двойного нажатия)',
    importedFromClipboard: 'Скриншот импортирован из буфера/файла (Шаг #{n})',
    importError: 'Ошибка импорта изображения',
    quickComment: 'Быстрый комментарий',
    stepEmptyPromptTitle: 'Снимите шаг на экране',
    stepEmptyPromptDesc: 'Выделите область кнопкой мыши прямо на видео-превью. Кадр моментально зафиксируется, и здесь откроются быстрые комментарии.',
    tipDrag: '1. Зажмите ЛКМ и обведите нужную кнопку',
    tipClick: '2. Или просто кликните в нужную точку',
    tipVoice: '3. Диктуйте голосом без токенов и ИИ',
    timelineTitle: 'Шаги',
    noStepsYet: 'Шагов пока нет. Сделайте первый снимок на превью экрана выше!',
    photoStep: 'Фото #',
    pipFallbackMsg: 'Режим Document Picture-in-Picture недоступен в этом браузере. Открыт плавающий пульт на странице.',
  },
};

export const LiveCaptureWorkspace: React.FC<LiveCaptureWorkspaceProps> = ({
  project,
  screenshots,
  onProjectUpdated,
  onOpenEditorStep,
  uiLang = 'en',
  isDarkMode = false,
}) => {
  // --- Language State ---
  const [lang, setLang] = useState<'en' | 'ru'>(uiLang);
  useEffect(() => {
    setLang(uiLang);
  }, [uiLang]);
  const text = translations[lang];

  // --- Stream & Video State ---
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isCapturingScreen, setIsCapturingScreen] = useState(false);
  const [videoResolution, setVideoResolution] = useState<{ width: number; height: number } | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pipVideoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pipContainerRef = useRef<HTMLDivElement | null>(null);

  // --- Document Picture-in-Picture State ---
  const [pipWindow, setPipWindow] = useState<Window | null>(null);
  const [showInAppMiniRemote, setShowInAppMiniRemote] = useState(false);
  const [switchHint, setSwitchHint] = useState(false);
  const [resizeHintHidden, setResizeHintHidden] = useState<boolean>(() => {
    try {
      return localStorage.getItem('gct_pip_resize_hint_hidden') === '1';
    } catch {
      return false;
    }
  });
  const hideResizeHint = () => {
    setResizeHintHidden(true);
    try {
      localStorage.setItem('gct_pip_resize_hint_hidden', '1');
    } catch {
      // ignore
    }
  };
  const [pipViewMode, setPipViewMode] = useState<PipViewMode>('live');
  const [pipCollapsed, setPipCollapsed] = useState(false);
  // Auto mode: save a step by itself whenever the recorded screen changes and then stays still for a moment.
  const [autoMode, setAutoMode] = useState(false);
  const [autoPauseMs, setAutoPauseMs] = useState<number>(500);
  const [autoCount, setAutoCount] = useState(0);
  const pipSavedRectRef = useRef<{ w: number; h: number; x: number; y: number } | null>(null);

  // --- Active Draw Mode & Interaction ---
  const [drawMode, setDrawMode] = useState<DrawMode>('shoot');
  const [isMouseDown, setIsMouseDown] = useState(false);
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [currentBox, setCurrentBox] = useState<BoxRect | null>(null);

  // --- Quick Step Editing / Commenting Panel ---
  const [activeStepId, setActiveStepId] = useState<string | null>(null);
  const [activeActionType, setActiveActionType] = useState<ActionType>('click');
  const [instructionText, setInstructionText] = useState('');

  // Input refs to restore focus smoothly
  const pipInstructionInputRef = useRef<HTMLTextAreaElement | null>(null);
  const sidebarInstructionInputRef = useRef<HTMLTextAreaElement | null>(null);

  // --- Voice Dictation State ---
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [voiceLang, setVoiceLang] = useState<'ru-RU' | 'en-US'>(uiLang === 'ru' ? 'ru-RU' : 'en-US');
  const [liveTranscript, setLiveTranscript] = useState('');
  const voiceControllerRef = useRef<VoiceDictationController | null>(null);

  // --- Notification / Feedback Banner ---
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  // --- Screenshot Object URL Cache ---
  const [assetUrls, setAssetUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    const urls: Record<string, string> = {};
    screenshots.forEach((s) => {
      urls[s.id] = URL.createObjectURL(s.blob);
    });
    setAssetUrls(urls);

    return () => {
      Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
    };
  }, [screenshots]);

  const showBanner = useCallback((msg: string) => {
    setBannerMessage(msg);
    setTimeout(() => {
      setBannerMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  // --- Item 4: Guaranteed PiP cleanup on component unmount ---
  useEffect(() => {
    return () => {
      closePipWindow();
      setPipWindow(null);
    };
  }, []);

  // --- Voice Controller Initialization ---
  useEffect(() => {
    if (!isSpeechRecognitionSupported()) return;

    const controller = new VoiceDictationController(voiceLang);
    voiceControllerRef.current = controller;

    controller.onTranscript = (transcript: string) => {
      setLiveTranscript(transcript);
    };

    controller.onParsedStep = (parsed: ParsedVoiceStep) => {
      setActiveActionType(parsed.act);
      const unifiedText = lang === 'ru' ? (parsed.ru || parsed.en) : (parsed.en || parsed.ru);
      setInstructionText(unifiedText);
      if (activeStepId) {
        const updatedSteps = project.steps.map((s) =>
          s.id === activeStepId ? { ...s, act: parsed.act, ru: unifiedText, en: unifiedText } : s
        );
        updateProject(project.id, { steps: updatedSteps }).then(() => onProjectUpdated());
      }
      showBanner(`${text.voiceHeard}${unifiedText}`);
    };

    controller.onStateChange = (listening: boolean) => {
      setIsVoiceActive(listening);
      if (!listening) {
        setLiveTranscript('');
      }
    };

    controller.onError = (err: string) => {
      console.warn('Voice recognition error:', err);
      setIsVoiceActive(false);
    };

    return () => {
      controller.destroy();
      voiceControllerRef.current = null;
    };
  }, [showBanner, voiceLang, lang, activeStepId, project.id, project.steps, onProjectUpdated, text.voiceHeard]);

  // Sync voice language changes
  const handleToggleVoiceLang = () => {
    const nextLang = voiceLang === 'ru-RU' ? 'en-US' : 'ru-RU';
    setVoiceLang(nextLang);
    voiceControllerRef.current?.setLanguage(nextLang);
  };

  const handleToggleVoice = () => {
    if (!isSpeechRecognitionSupported()) {
      showBanner(text.voiceNotSupported);
      return;
    }
    const controller = voiceControllerRef.current;
    if (!controller) return;

    if (isVoiceActive) {
      controller.stop();
    } else {
      controller.start(voiceLang);
    }
  };

  // --- Attach MediaStream to Video Elements ---
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch((err) => console.warn('Video play error:', err));
    }
    if (pipVideoRef.current && stream) {
      pipVideoRef.current.srcObject = stream;
      pipVideoRef.current.play().catch((err) => console.warn('PiP Video play error:', err));
    }
  }, [stream, pipWindow]);

  // The hint is only useful while this tab is still in front.
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') setSwitchHint(false);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // --- Register PiP Close Listener ---
  useEffect(() => {
    const unsubscribe = onPipClose(() => {
      setPipWindow(null);
      setPipViewMode('live');
      setPipCollapsed(false);
    });
    return () => unsubscribe();
  }, []);

  // --- Screen Capture Management ---
  const handleStartCapture = async (openRecorderAfter = false) => {
    try {
      // CaptureController lets us ask Chrome to switch to the chosen tab right after "Share".
      const CaptureCtor = (window as any).CaptureController;
      const controller = CaptureCtor ? new CaptureCtor() : null;
      const mediaStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'browser',
          frameRate: { ideal: 30, max: 60 },
        },
        audio: false,
        ...(controller ? { controller } : {}),
      } as DisplayMediaStreamOptions);
      // Chrome keeps the click activation for about 5 seconds. While it is still active we can both
      // follow the captured tab AND open the floating recorder. If the teacher was slow, the recorder
      // cannot open any more, so we stay on this tab and ask for one more click.
      const activationLeft = Boolean(navigator.userActivation?.isActive);
      try {
        // Must run in the same task as the resolved promise, before any further await.
        controller?.setFocusBehavior?.(activationLeft || !openRecorderAfter ? 'focus-captured-surface' : 'no-focus-change');
        (window as any).__gctFocusResult = activationLeft ? 'focus-captured-surface' : 'no-focus-change';
      } catch (e: any) {
        (window as any).__gctFocusResult = 'error: ' + (e?.name || e);
      }
      if (openRecorderAfter && isPipSupported() && !isPipOpen()) {
        if (activationLeft) {
          void handleTogglePip();
        } else {
          showBanner(text.recorderNextMsg);
        }
      }

      setStream(mediaStream);
      setIsCapturingScreen(true);
      // If Chrome stayed on this tab (it does not always follow the focus request), tell the teacher what to do.
      window.setTimeout(() => {
        if (document.visibilityState === 'visible') {
          setSwitchHint(true);
          window.setTimeout(() => setSwitchHint(false), 20000);
        }
      }, 1500);
      setPipViewMode('live');

      const track = mediaStream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          handleStopCapture();
        };

        const settings = track.getSettings();
        if (settings.width && settings.height) {
          setVideoResolution({ width: settings.width, height: settings.height });
        }
      }

      showBanner(text.captureStartedMsg);
    } catch (err: any) {
      if (err.name !== 'NotAllowedError') {
        console.error('getDisplayMedia error:', err);
        showBanner(text.captureErrorMsg);
      }
    }
  };

  const handleStopCapture = () => {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }
    setStream(null);
    setIsCapturingScreen(false);
    setVideoResolution(null);
    if (pipVideoRef.current) pipVideoRef.current.srcObject = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    showBanner(text.captureStoppedMsg);
  };

  const handleRestartCapture = async () => {
    handleStopCapture();
    setTimeout(() => {
      handleStartCapture();
    }, 250);
  };

  // --- Minimize the floating recorder to a small bar in the bottom-right corner and back ---
  // Needs the click (user activation) that triggers it; the video element stays mounted so the stream keeps running.
  const handleTogglePipCollapse = () => {
    const win = pipWindow;
    if (!win) return;
    try {
      if (!pipCollapsed) {
        pipSavedRectRef.current = { w: win.outerWidth, h: win.outerHeight, x: win.screenX, y: win.screenY };
        const w = 440;
        const h = 150;
        win.resizeTo(w, h);
        win.document.body.style.overflow = 'hidden'; // no scrollbars on the small bar
        const scr = window.screen as Screen & { availLeft?: number; availTop?: number };
        win.moveTo((scr.availLeft ?? 0) + scr.availWidth - w - 16, (scr.availTop ?? 0) + scr.availHeight - h - 16);
      } else {
        win.document.body.style.overflow = 'auto';
        const saved = pipSavedRectRef.current;
        if (saved) {
          win.resizeTo(saved.w, saved.h);
          win.moveTo(saved.x, saved.y);
        }
      }
    } catch (err) {
      console.warn('Could not resize the floating recorder:', err);
    }
    setPipCollapsed((v) => !v);
  };

  // --- Picture-in-Picture Remote Controls ---
  const handleTogglePip = async () => {
    if (pipWindow) {
      closePipWindow();
      setPipWindow(null);
      setPipCollapsed(false);
      return;
    }

    if (isPipSupported()) {
      // Comfortable default (about 420x560), never bigger than the screen.
      const availW = window.screen?.availWidth || 1280;
      const availH = window.screen?.availHeight || 800;
      const win = await openPipWindow({
        width: Math.max(320, Math.min(420, availW - 40)),
        height: Math.max(420, Math.min(560, availH - 80)),
      });
      if (win) {
        // Apply theme to PiP window document body
        try {
          win.document.body.style.backgroundColor = isDarkMode ? '#020617' : '#ffffff';
          win.document.body.style.color = isDarkMode ? '#f8fafc' : '#0f172a';
        } catch {
          // ignore
        }
        setPipWindow(win);
        // Connect stream to video in PiP window
        setTimeout(() => {
          if (pipVideoRef.current && stream) {
            pipVideoRef.current.srcObject = stream;
            pipVideoRef.current.play().catch(() => {});
          }
        }, 150);
      }
    } else {
      setShowInAppMiniRemote((prev) => !prev);
      showBanner(text.pipFallbackMsg);
    }
  };

  // --- One-action start: open the floating recorder first (needs this click),
  // then the teacher picks the tab from inside it. Chrome switches to the chosen
  // tab and the always-on-top recorder is already there. Without Document PiP
  // (Firefox, Safari) we ask for the tab directly and show the in-page recorder.
  const handleStartRecording = async () => {
    if (!isCapturingScreen) {
      // One click: the tab picker belongs to THIS window (so Chrome switches to the chosen tab after
      // "Share"), and the floating recorder opens right after the choice, from the same click.
      if (!isPipSupported()) setShowInAppMiniRemote(true);
      await handleStartCapture(true);
      return;
    }
    if (isPipSupported()) {
      if (pipWindow) {
        try {
          pipWindow.focus();
        } catch {
          // ignore
        }
      } else {
        await handleTogglePip();
      }
    }
  };

  // --- Item 4: Smooth transition to Step Editor without black screen ---
  const handleOpenEditor = (stepId?: string) => {
    closePipWindow();
    setPipWindow(null);
    handleStopCapture();
    try {
      window.focus();
    } catch {
      // ignore
    }
    const targetId = stepId || activeStep?.id || project.steps[0]?.id;
    if (targetId && onOpenEditorStep) {
      onOpenEditorStep(targetId);
    }
  };

  // --- High-Resolution Frame Capture Helper ---
  const captureCurrentVideoFrame = async (): Promise<Blob> => {
    const video = videoRef.current || pipVideoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      throw new Error('Video stream is not available to capture frame');
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to get 2D canvas context');

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to generate PNG Blob'));
      }, 'image/png');
    });
  };

  // --- Active Step & Last Screenshot Data ---
  const activeStep = useMemo(() => {
    if (!activeStepId) return null;
    return project.steps.find((s) => s.id === activeStepId) || null;
  }, [activeStepId, project.steps]);

  const activeStepIndex = useMemo(() => {
    if (!activeStep) return -1;
    return project.steps.findIndex((s) => s.id === activeStep.id);
  }, [activeStep, project.steps]);

  const lastCapturedScreenshot = useMemo(() => {
    if (!screenshots.length) return null;
    if (activeStep) {
      return screenshots.find((s) => s.id === activeStep.screenshotId) || screenshots[screenshots.length - 1];
    }
    return screenshots[screenshots.length - 1];
  }, [screenshots, activeStep]);

  // --- Item 1: Synchronize instructionText ONLY when activeStep ID changes, NOT on every keystroke! ---
  useEffect(() => {
    if (activeStep) {
      setActiveActionType(activeStep.act);
      const unifiedText = lang === 'ru' ? (activeStep.ru || activeStep.en) : (activeStep.en || activeStep.ru);
      setInstructionText(unifiedText || '');
    } else {
      setInstructionText('');
    }
  }, [activeStep?.id, lang]);

  // --- Coordinate Mapping Helpers (Normalized 0..100) ---
  const getNormalizedPoint = (
    clientX: number,
    clientY: number,
    container: HTMLElement,
    media: HTMLVideoElement | HTMLImageElement | null
  ): { x: number; y: number } => {
    const rect = container.getBoundingClientRect();
    const clickX = clientX - rect.left;
    const clickY = clientY - rect.top;

    let mediaW = 0;
    let mediaH = 0;
    // Duck typing on purpose: elements inside the floating recorder (Document PiP)
    // belong to another window, so `instanceof HTMLVideoElement` is false there and
    // the box ended up vertically shifted on letterboxed video.
    if (media && 'videoWidth' in media) {
      mediaW = media.videoWidth;
      mediaH = media.videoHeight;
    } else if (media && 'naturalWidth' in media) {
      mediaW = media.naturalWidth;
      mediaH = media.naturalHeight;
    }

    if (mediaW && mediaH) {
      const mediaAspect = mediaW / mediaH;
      const containerAspect = rect.width / rect.height;

      let renderW = rect.width;
      let renderH = rect.height;
      let offsetX = 0;
      let offsetY = 0;

      if (containerAspect > mediaAspect) {
        renderH = rect.height;
        renderW = renderH * mediaAspect;
        offsetX = (rect.width - renderW) / 2;
      } else {
        renderW = rect.width;
        renderH = renderW / mediaAspect;
        offsetY = (rect.height - renderH) / 2;
      }

      const clampedX = Math.max(0, Math.min(renderW, clickX - offsetX));
      const clampedY = Math.max(0, Math.min(renderH, clickY - offsetY));

      return {
        x: (clampedX / renderW) * 100,
        y: (clampedY / renderH) * 100,
      };
    }

    return {
      x: Math.max(0, Math.min(100, (clickX / rect.width) * 100)),
      y: Math.max(0, Math.min(100, (clickY / rect.height) * 100)),
    };
  };

  // --- Interactive Draw-to-Shoot & Refine Handler ---
  const handleInteractionStart = (
    clientX: number,
    clientY: number,
    container: HTMLElement,
    media: HTMLVideoElement | HTMLImageElement | null
  ) => {
    const point = getNormalizedPoint(clientX, clientY, container, media);
    setIsMouseDown(true);
    setStartPoint(point);
    setCurrentBox({ x: point.x, y: point.y, w: 0, h: 0 });
  };

  const handleInteractionMove = (
    clientX: number,
    clientY: number,
    container: HTMLElement,
    media: HTMLVideoElement | HTMLImageElement | null
  ) => {
    if (!isMouseDown || !startPoint) return;
    const current = getNormalizedPoint(clientX, clientY, container, media);

    const x = Math.min(startPoint.x, current.x);
    const y = Math.min(startPoint.y, current.y);
    const w = Math.abs(current.x - startPoint.x);
    const h = Math.abs(current.y - startPoint.y);

    setCurrentBox({ x, y, w, h });
  };

  const handleInteractionEnd = async (isFrozenContext = false) => {
    if (!isMouseDown || !startPoint) return;
    setIsMouseDown(false);

    let finalBox: BoxRect;
    const box = currentBox;

    // If mouse was simply clicked without drag (< 1.5%), make default 12% x 7% box around click
    if (!box || (box.w < 1.5 && box.h < 1.5)) {
      const bw = 12;
      const bh = 7;
      finalBox = {
        x: Math.max(0, Math.min(100 - bw, startPoint.x - bw / 2)),
        y: Math.max(0, Math.min(100 - bh, startPoint.y - bh / 2)),
        w: bw,
        h: bh,
      };
    } else {
      finalBox = {
        x: Math.round(box.x * 10) / 10,
        y: Math.round(box.y * 10) / 10,
        w: Math.max(1, Math.round(box.w * 10) / 10),
        h: Math.max(1, Math.round(box.h * 10) / 10),
      };
    }

    setStartPoint(null);
    setCurrentBox(null);

    // If we are in Frozen context (refining existing step's box)
    if (isFrozenContext && activeStep) {
      const defaultCursor = computeDefaultCursorPos(finalBox);
      const updatedSteps = project.steps.map((s) =>
        s.id === activeStep.id
          ? {
              ...s,
              box: finalBox,
              cursorPos: defaultCursor,
            }
          : s
      );
      await updateProject(project.id, { steps: updatedSteps });
      await onProjectUpdated();
      showBanner(text.boxUpdatedMsg);
      return;
    }

    // Branch by DrawMode:
    if (drawMode === 'blur') {
      if (!lastCapturedScreenshot) {
        showBanner(text.noFrameForBlur);
        return;
      }
      const updatedBlurBoxes = [...lastCapturedScreenshot.blurBoxes, finalBox];
      await updateScreenshot(lastCapturedScreenshot.id, { blurBoxes: updatedBlurBoxes });
      await onProjectUpdated();
      showBanner(text.blurApplied);
      setDrawMode('shoot');
      return;
    }

    if (drawMode === 'add_step_same_frame') {
      if (!lastCapturedScreenshot) {
        showBanner(text.firstSnapAFrame);
        return;
      }
      const newStepId = generateId();
      const def = ACTION_DEFAULTS[lang][activeActionType];
      const initialText = def.placeholder;
      const defaultCursor = computeDefaultCursorPos(finalBox);
      const newStep: GuideStep = {
        id: newStepId,
        screenshotId: lastCapturedScreenshot.id,
        act: activeActionType,
        box: finalBox,
        cursorPos: defaultCursor,
        ru: lang === 'ru' ? initialText : ACTION_DEFAULTS.ru[activeActionType].placeholder,
        en: lang === 'en' ? initialText : ACTION_DEFAULTS.en[activeActionType].placeholder,
      };

      await updateProject(project.id, {
        steps: [...project.steps, newStep],
      });
      await onProjectUpdated();
      setActiveStepId(newStepId);
      setInstructionText(initialText);
      setPipViewMode('frozen');
      showBanner(text.stepAddedSameFrame.replace('{n}', String(project.steps.length + 1)));
      setDrawMode('shoot');
      return;
    }

    // Default: 'shoot' mode -> Capture frame from video and create new step
    try {
      const blob = await captureCurrentVideoFrame();
      const filename = `shot_${Date.now()}.png`;
      const asset = await addScreenshot(project.id, blob, filename);

      const newStepId = generateId();
      const def = ACTION_DEFAULTS[lang][activeActionType];
      const initialText = def.placeholder;
      const defaultCursor = computeDefaultCursorPos(finalBox);
      const newStep: GuideStep = {
        id: newStepId,
        screenshotId: asset.id,
        act: activeActionType,
        box: finalBox,
        cursorPos: defaultCursor,
        ru: lang === 'ru' ? initialText : ACTION_DEFAULTS.ru[activeActionType].placeholder,
        en: lang === 'en' ? initialText : ACTION_DEFAULTS.en[activeActionType].placeholder,
      };

      await updateProject(project.id, {
        steps: [...project.steps, newStep],
      });
      await onProjectUpdated();

      setActiveStepId(newStepId);
      setInstructionText(initialText);
      setPipViewMode('frozen');
      showBanner(text.stepCapturedMsg.replace('{n}', String(project.steps.length + 1)));
    } catch (err: any) {
      console.error('Error capturing shot:', err);
      showBanner(text.captureErrorMsg);
    }
  };

  // --- Explicit Snap Frame & Highlight Button ---
  const handleSnapAndFreeze = async () => {
    try {
      const blob = await captureCurrentVideoFrame();
      const filename = `shot_${Date.now()}.png`;
      const asset = await addScreenshot(project.id, blob, filename);

      const newStepId = generateId();
      const initialBox: BoxRect = { x: 30, y: 35, w: 28, h: 14 };
      const def = ACTION_DEFAULTS[lang][activeActionType];
      const initialText = def.placeholder;
      const defaultCursor = computeDefaultCursorPos(initialBox);
      const newStep: GuideStep = {
        id: newStepId,
        screenshotId: asset.id,
        act: activeActionType,
        box: initialBox,
        cursorPos: defaultCursor,
        ru: lang === 'ru' ? initialText : ACTION_DEFAULTS.ru[activeActionType].placeholder,
        en: lang === 'en' ? initialText : ACTION_DEFAULTS.en[activeActionType].placeholder,
      };

      await updateProject(project.id, {
        steps: [...project.steps, newStep],
      });
      await onProjectUpdated();

      setActiveStepId(newStepId);
      setInstructionText(initialText);
      setPipViewMode('frozen');
      showBanner(text.stepCapturedMsg.replace('{n}', String(project.steps.length + 1)));
    } catch (err: any) {
      console.error('Error snapping frame:', err);
      showBanner(text.captureErrorMsg);
    }
  };

  // --- Auto mode: save a step by itself when the recorded screen changes and then stays still ---
  // The page cannot see clicks inside another tab, so this watches the picture instead: a small grayscale-free
  // thumbnail of the video is compared every 250 ms. A step is saved when (a) the screen differs enough from the
  // last saved one and (b) it has not moved for the chosen pause. The highlight is set later in the editor.
  const projectRef = useRef(project);
  projectRef.current = project;
  const onProjectUpdatedRef = useRef(onProjectUpdated);
  onProjectUpdatedRef.current = onProjectUpdated;
  const autoBusyRef = useRef(false);
  const autoLastStepsRef = useRef<GuideStep[]>([]);

  useEffect(() => {
    if (!autoMode || !isCapturingScreen || pipViewMode === 'frozen') return;
    const host: Window = pipWindow || window;
    const W = 96;
    const H = 54;
    const TICK = 250;
    const MOVING = 0.02; // share of pixels that changed since the previous tick = "still moving"
    const CHANGED = 0.03; // share of pixels that differ from the last saved screen = "new screen"
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const thumb = (): Uint8ClampedArray | null => {
      const video = (pipWindow && pipVideoRef.current) || videoRef.current || pipVideoRef.current;
      if (!video || !video.videoWidth) return null;
      ctx.drawImage(video, 0, 0, W, H);
      return ctx.getImageData(0, 0, W, H).data;
    };
    const diffShare = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4) {
        const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
        if (d > 60) n++;
      }
      return n / (W * H);
    };

    const saveAutoStep = async () => {
      const blob = await captureCurrentVideoFrame();
      const proj = projectRef.current;
      const asset = await addScreenshot(proj.id, blob, `shot_auto_${Date.now()}.png`);
      const initialBox: BoxRect = { x: 15, y: 15, w: 70, h: 70 };
      const newStep: GuideStep = {
        id: generateId(),
        screenshotId: asset.id,
        act: 'look',
        box: initialBox,
        cursorPos: computeDefaultCursorPos(initialBox),
        ru: ACTION_DEFAULTS.ru.look.placeholder,
        en: ACTION_DEFAULTS.en.look.placeholder,
      };
      const base = autoLastStepsRef.current.length > proj.steps.length ? autoLastStepsRef.current : proj.steps;
      const nextSteps = [...base, newStep];
      autoLastStepsRef.current = nextSteps;
      await updateProject(proj.id, { steps: nextSteps });
      await onProjectUpdatedRef.current();
      setAutoCount((c) => c + 1);
    };

    let ref: Uint8ClampedArray | null = thumb();
    let prev: Uint8ClampedArray | null = ref;
    let still = 0;
    const timer = host.setInterval(async () => {
      const cur = thumb();
      if (!cur) return;
      if (!ref || !prev) {
        ref = cur;
        prev = cur;
        return;
      }
      const moving = diffShare(cur, prev) > MOVING;
      prev = cur;
      still = moving ? 0 : still + TICK;
      if (still >= autoPauseMs && !autoBusyRef.current && diffShare(cur, ref) > CHANGED) {
        autoBusyRef.current = true;
        ref = cur;
        try {
          await saveAutoStep();
        } catch (err) {
          console.error('Auto capture failed:', err);
        } finally {
          autoBusyRef.current = false;
        }
      }
    }, TICK);
    return () => host.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoMode, isCapturingScreen, pipWindow, autoPauseMs, pipViewMode]);

  // Auto mode makes no sense without a live recording
  useEffect(() => {
    if (!isCapturingScreen) setAutoMode(false);
  }, [isCapturingScreen]);

  // --- Snapshot Full Frame Button ---
  const handleCaptureFullFrame = async () => {
    try {
      const blob = await captureCurrentVideoFrame();
      const filename = `shot_full_${Date.now()}.png`;
      const asset = await addScreenshot(project.id, blob, filename);

      const newStepId = generateId();
      const def = ACTION_DEFAULTS[lang].look;
      const initialText = def.placeholder;
      const initialBox: BoxRect = { x: 15, y: 15, w: 70, h: 70 };
      const newStep: GuideStep = {
        id: newStepId,
        screenshotId: asset.id,
        act: 'look',
        box: initialBox,
        cursorPos: computeDefaultCursorPos(initialBox),
        ru: lang === 'ru' ? initialText : ACTION_DEFAULTS.ru.look.placeholder,
        en: lang === 'en' ? initialText : ACTION_DEFAULTS.en.look.placeholder,
      };

      await updateProject(project.id, {
        steps: [...project.steps, newStep],
      });
      await onProjectUpdated();
      setActiveStepId(newStepId);
      setActiveActionType('look');
      setInstructionText(initialText);
      setPipViewMode('frozen');
      showBanner(text.fullFrameCapturedMsg.replace('{n}', String(project.steps.length + 1)));
    } catch (err: any) {
      console.error(err);
      showBanner(text.captureErrorMsg);
    }
  };

  // --- Quick capture (collapsed bar): save the whole frame as a step and stay on the live stream ---
  // No highlight is drawn here; boxes are set later in the editor. A short lock ignores an accidental double click.
  const quickBusyRef = useRef(false);
  const handleQuickCapture = async () => {
    if (quickBusyRef.current || !isCapturingScreen) return;
    quickBusyRef.current = true;
    try {
      const blob = await captureCurrentVideoFrame();
      const proj = projectRef.current;
      const asset = await addScreenshot(proj.id, blob, `shot_quick_${Date.now()}.png`);
      const initialBox: BoxRect = { x: 15, y: 15, w: 70, h: 70 };
      const newStep: GuideStep = {
        id: generateId(),
        screenshotId: asset.id,
        act: 'look',
        box: initialBox,
        cursorPos: computeDefaultCursorPos(initialBox),
        ru: ACTION_DEFAULTS.ru.look.placeholder,
        en: ACTION_DEFAULTS.en.look.placeholder,
      };
      await updateProject(proj.id, { steps: [...proj.steps, newStep] });
      await onProjectUpdatedRef.current();
    } catch (err) {
      console.error('Quick capture failed:', err);
      showBanner(text.captureErrorMsg);
    } finally {
      // keep the lock until React has re-rendered with the new step list
      setTimeout(() => {
        quickBusyRef.current = false;
      }, 400);
    }
  };

  // Collapsed bar: leave the frozen view and go back to the live stream
  const handleBackToLive = () => {
    setPipViewMode('live');
    setActiveStepId(null);
    setLiveTranscript('');
    setDrawMode('shoot');
  };

  // --- Backup to a file on disk: manual "Save" button + autosave ---
  // The project already lives in the browser database, but a cleared browser or a different profile would lose it.
  // The first press of "Save" lets the user pick a file once (the picker opens in Downloads); after that the same
  // file is rewritten silently, by the button and by autosave (a few seconds after any change, and when the tab is hidden).
  const [backup, setBackup] = useState<{ at: number | null; auto: boolean; state: 'none' | 'ready' | 'locked' }>({
    at: null,
    auto: false,
    state: 'none',
  });
  const backupTimerRef = useRef<number | null>(null);
  const backupSavedKeyRef = useRef('');
  const backupHintedRef = useRef(false);
  const backupStateRef = useRef(backup.state);
  backupStateRef.current = backup.state;
  const backupKey = (p: GuideProject) => `${p.updatedAt}:${p.steps.length}`;

  useEffect(() => {
    let alive = true;
    getBackupState(project.id).then((s) => alive && setBackup((b) => ({ ...b, state: s })));
    return () => {
      alive = false;
    };
  }, [project.id]);

  const runBackup = async (interactive: boolean) => {
    const proj = projectRef.current;
    if (proj.steps.length === 0 && !interactive) return;
    const res = await saveBackup(proj, { interactive, host: interactive && pipWindow ? pipWindow : window });
    if (res.ok) {
      backupSavedKeyRef.current = backupKey(proj);
      setBackup({ at: res.at, auto: !interactive, state: res.mode === 'file' ? 'ready' : 'none' });
      if (interactive) showBanner(res.mode === 'file' ? text.backupSavedMsg : text.backupDownloadMsg);
    } else if (res.reason === 'needs-permission') {
      setBackup((b) => ({ ...b, state: 'locked' }));
    } else if (res.reason === 'error' && interactive) {
      showBanner(text.backupFailMsg);
    }
  };

  // Autosave: at most one write per 15 s while the project keeps changing
  useEffect(() => {
    if (project.steps.length === 0) return;
    if (backupKey(project) === backupSavedKeyRef.current) return;
    if (backupStateRef.current === 'none') {
      if (!backupHintedRef.current) {
        backupHintedRef.current = true;
        showBanner(text.backupHintMsg);
      }
      return;
    }
    if (backupTimerRef.current !== null) return;
    backupTimerRef.current = window.setTimeout(() => {
      backupTimerRef.current = null;
      void runBackup(false);
    }, 15000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.updatedAt, project.steps.length, backup.state]);

  useEffect(
    () => () => {
      if (backupTimerRef.current !== null) window.clearTimeout(backupTimerRef.current);
    },
    []
  );

  // The user switches to the recorded tab: write right away while this one is hidden
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState !== 'hidden') return;
      const p = projectRef.current;
      if (p.steps.length > 0 && backupStateRef.current === 'ready' && backupKey(p) !== backupSavedKeyRef.current) {
        void runBackup(false);
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const backupLabel = () => {
    if (backup.state === 'locked') return text.backupLocked;
    if (!backup.at) return text.backupNever;
    const t = new Date(backup.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return (backup.auto ? text.backupAutoAt : text.backupAt).replace('{t}', t);
  };

  // --- Item 1: Action Type Chip Click with trailing space & auto-focus ---
  const handleUpdateStepAction = async (newAct: ActionType) => {
    setActiveActionType(newAct);
    const defs = ACTION_DEFAULTS[lang];
    const prevDef = defs[activeActionType];
    const newDef = defs[newAct];

    let newText = instructionText;
    const isGeneric =
      !newText.trim() ||
      Object.values(ACTION_DEFAULTS.en).some((d) => d.placeholder === newText) ||
      Object.values(ACTION_DEFAULTS.ru).some((d) => d.placeholder === newText);

    if (isGeneric) {
      newText = newDef.prefix; // e.g. "Click " with trailing space!
    } else if (newText.startsWith(prevDef.prefix)) {
      newText = newDef.prefix + newText.slice(prevDef.prefix.length);
    } else {
      let replaced = false;
      for (const l of ['en', 'ru'] as const) {
        for (const a of Object.keys(ACTION_DEFAULTS[l]) as ActionType[]) {
          const p = ACTION_DEFAULTS[l][a].prefix;
          if (newText.startsWith(p)) {
            newText = newDef.prefix + newText.slice(p.length);
            replaced = true;
            break;
          }
        }
        if (replaced) break;
      }
    }

    setInstructionText(newText);

    if (activeStep) {
      const updatedSteps = project.steps.map((s) =>
        s.id === activeStep.id ? { ...s, act: newAct, ru: newText, en: newText } : s
      );
      await updateProject(project.id, { steps: updatedSteps });
      await onProjectUpdated();
    }

    setTimeout(() => {
      pipInstructionInputRef.current?.focus();
      sidebarInstructionInputRef.current?.focus();
    }, 50);
  };

  // --- Single Instruction Change (NEVER strips trailing spaces) ---
  const handleInstructionChange = async (val: string) => {
    setInstructionText(val);
    if (activeStep) {
      const updatedSteps = project.steps.map((s) => (s.id === activeStep.id ? { ...s, ru: val, en: val } : s));
      await updateProject(project.id, { steps: updatedSteps });
      await onProjectUpdated();
    }
  };

  // --- InteractiveBoxEditor Callbacks for Frozen Step and PiP ---
  const handleStepBoxAndCursorChange = useCallback(
    async (newBox: BoxRect, newCursorPos: { x: number; y: number }) => {
      if (!activeStep) return;
      const updatedSteps = project.steps.map((s) =>
        s.id === activeStep.id
          ? {
              ...s,
              box: newBox,
              cursorPos: newCursorPos,
            }
          : s
      );
      await updateProject(project.id, { steps: updatedSteps });
      await onProjectUpdated();
      showBanner(text.boxUpdatedMsg);
    },
    [activeStep, project.id, project.steps, onProjectUpdated, showBanner, text.boxUpdatedMsg]
  );

  const handleBoxDrawComplete = useCallback(
    async (drawnBox: BoxRect, mode: 'target' | 'blur' | 'globalBlur' | 'mask') => {
      if (mode === 'blur') {
        if (!lastCapturedScreenshot) return;
        const updatedBlurBoxes = [...lastCapturedScreenshot.blurBoxes, drawnBox];
        await updateScreenshot(lastCapturedScreenshot.id, { blurBoxes: updatedBlurBoxes });
        await onProjectUpdated();
        showBanner(text.blurApplied);
        setDrawMode('shoot');
      }
    },
    [lastCapturedScreenshot, onProjectUpdated, showBanner, text.blurApplied]
  );

  // --- Blur Box Management Direct in PiP ---
  const handleRemoveBlurBox = useCallback(
    async (index: number) => {
      if (!lastCapturedScreenshot) return;
      const updated = lastCapturedScreenshot.blurBoxes.filter((_, i) => i !== index);
      await updateScreenshot(lastCapturedScreenshot.id, { blurBoxes: updated });
      await onProjectUpdated();
      showBanner(text.blurRemoved);
    },
    [lastCapturedScreenshot, onProjectUpdated, showBanner, text.blurRemoved]
  );

  const handleUpdateBlurBox = useCallback(
    async (index: number, newBox: BoxRect) => {
      if (!lastCapturedScreenshot) return;
      const updated = [...lastCapturedScreenshot.blurBoxes];
      updated[index] = newBox;
      await updateScreenshot(lastCapturedScreenshot.id, { blurBoxes: updated });
      await onProjectUpdated();
    },
    [lastCapturedScreenshot, onProjectUpdated]
  );

  const handleClearAllBlurs = useCallback(async () => {
    if (!lastCapturedScreenshot || !lastCapturedScreenshot.blurBoxes?.length) return;
    await updateScreenshot(lastCapturedScreenshot.id, { blurBoxes: [] });
    await onProjectUpdated();
    showBanner(text.blursCleared);
  }, [lastCapturedScreenshot, onProjectUpdated, showBanner, text.blursCleared]);

  const handleUndoLastBlur = useCallback(async () => {
    if (!lastCapturedScreenshot || !lastCapturedScreenshot.blurBoxes?.length) return;
    const updated = lastCapturedScreenshot.blurBoxes.slice(0, -1);
    await updateScreenshot(lastCapturedScreenshot.id, { blurBoxes: updated });
    await onProjectUpdated();
    showBanner(text.blurRemoved);
  }, [lastCapturedScreenshot, onProjectUpdated, showBanner, text.blurRemoved]);

  // Removes a step; its screenshot goes too unless another step still uses the same picture.
  const removeStepWithShot = async (stepId: string): Promise<number> => {
    const step = project.steps.find((s) => s.id === stepId);
    if (!step) return project.steps.length;
    const rest = project.steps.filter((s) => s.id !== stepId);
    await updateProject(project.id, { steps: rest });
    if (step.screenshotId && !rest.some((s) => s.screenshotId === step.screenshotId)) {
      await deleteScreenshot(step.screenshotId);
    }
    await onProjectUpdated();
    return rest.length;
  };

  const handleDeleteActiveStep = async () => {
    if (!activeStepId) return;
    await removeStepWithShot(activeStepId);
    setActiveStepId(null);
    setPipViewMode('live');
    setLiveTranscript('');
    setDrawMode('shoot');
    showBanner(text.stepDeletedMsg);
  };

  // Live view: take back the last saved step (can be pressed again for the one before it)
  const handleUndoLastStep = async () => {
    const last = project.steps[project.steps.length - 1];
    if (!last) return;
    const left = await removeStepWithShot(last.id);
    setActiveStepId(null);
    setPipViewMode('live');
    setDrawMode('shoot');
    showBanner(text.undoLastStepMsg.replace('{n}', String(left)));
  };

  // --- Clipboard (Ctrl+V) & File Upload Support ---
  const handleImportImageBlob = async (blob: Blob, name: string) => {
    try {
      const asset = await addScreenshot(project.id, blob, name);
      const newStepId = generateId();
      const def = ACTION_DEFAULTS[lang].click;
      const initialText = def.placeholder;
      const initialBox: BoxRect = { x: 30, y: 30, w: 20, h: 10 };
      const defaultCursor = computeDefaultCursorPos(initialBox);
      const newStep: GuideStep = {
        id: newStepId,
        screenshotId: asset.id,
        act: 'click',
        box: initialBox,
        cursorPos: defaultCursor,
        ru: lang === 'ru' ? initialText : ACTION_DEFAULTS.ru.click.placeholder,
        en: lang === 'en' ? initialText : ACTION_DEFAULTS.en.click.placeholder,
      };

      await updateProject(project.id, {
        steps: [...project.steps, newStep],
      });
      await onProjectUpdated();
      setActiveStepId(newStepId);
      setActiveActionType('click');
      setInstructionText(initialText);
      setPipViewMode('frozen');
      showBanner(text.importedFromClipboard.replace('{n}', String(project.steps.length + 1)));
    } catch (err: any) {
      console.error('Failed to import image blob:', err);
      showBanner(text.importError);
    }
  };

  // Global Ctrl+V listener
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        return;
      }

      if (!e.clipboardData) return;
      const items = e.clipboardData.items;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            await handleImportImageBlob(file, `clipboard_${Date.now()}.png`);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [project, onProjectUpdated]);

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !files.length) return;
    for (let i = 0; i < files.length; i++) {
      await handleImportImageBlob(files[i], files[i].name);
    }
    e.target.value = '';
  };

  // --- Helper to render live selection box overlay ---
  // The box is in percent of the VIDEO picture. The video sits letterboxed (object-contain) inside its
  // container, so the overlay must be placed inside the picture, not inside the whole container.
  const renderSelectionOverlay = (
    box: BoxRect | null,
    container?: HTMLElement | null,
    media?: HTMLVideoElement | null
  ) => {
    if (!box) return null;
    let style: React.CSSProperties = {
      left: `${box.x}%`,
      top: `${box.y}%`,
      width: `${box.w}%`,
      height: `${box.h}%`,
    };
    const mw = media?.videoWidth || 0;
    const mh = media?.videoHeight || 0;
    if (container && mw && mh) {
      const rect = container.getBoundingClientRect();
      if (rect.width && rect.height) {
        const mediaAspect = mw / mh;
        let renderW = rect.width;
        let renderH = rect.height;
        let offsetX = 0;
        let offsetY = 0;
        if (rect.width / rect.height > mediaAspect) {
          renderW = rect.height * mediaAspect;
          offsetX = (rect.width - renderW) / 2;
        } else {
          renderH = rect.width / mediaAspect;
          offsetY = (rect.height - renderH) / 2;
        }
        style = {
          left: offsetX + (box.x / 100) * renderW,
          top: offsetY + (box.y / 100) * renderH,
          width: (box.w / 100) * renderW,
          height: (box.h / 100) * renderH,
        };
      }
    }
    return (
      <div
        className="absolute border-2 border-rose-500 bg-rose-500/20 pointer-events-none shadow-[0_0_14px_rgba(244,63,94,0.8)] z-20"
        style={style}
      >
        <div className="absolute -top-6 left-0 bg-rose-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow">
          {Math.round(box.w)}% × {Math.round(box.h)}%
        </div>
      </div>
    );
  };

  // --- Render Floating Remote Controls (PiP Portal & In-App Widget) ---
  const renderRemoteControls = (isPip: boolean) => {
    const isFrozen = pipViewMode === 'frozen' && Boolean(activeStep && assetUrls[activeStep.screenshotId]);
    const currentStepNum = activeStepIndex >= 0 ? activeStepIndex + 1 : project.steps.length;
    const blurBoxesCount = lastCapturedScreenshot?.blurBoxes?.length || 0;

    const collapsed = isPip && pipCollapsed;

    return (
      <>
      {collapsed && (
        <div
          data-testid="pip-collapsed-bar"
          className={`h-screen flex flex-col justify-center gap-2 px-3 select-none ${
            isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-white text-slate-800'
          }`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex rounded-full h-3 w-3 shrink-0 ${
                isFrozen ? 'bg-sky-400' : isCapturingScreen ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            <span className="text-xs font-bold">{text.stepsCount}</span>
            <span
              data-testid="pip-collapsed-count"
              className="text-lg leading-none font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400"
            >
              {project.steps.length}
            </span>
            <div className="flex-1" />
            <button
              type="button"
              data-testid="pip-collapsed-save"
              onClick={() => void runBackup(true)}
              title={`${text.backupSaveTitle}\n${backupLabel()}`}
              className={`p-1.5 rounded border flex items-center gap-1 text-[11px] font-semibold ${
                backup.state === 'ready' && backup.at
                  ? 'border-emerald-500 text-emerald-600'
                  : 'border-amber-500 text-amber-600'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              {backup.at
                ? new Date(backup.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : lang === 'en' ? 'Save' : 'Сохр.'}
            </button>
            <button
              onClick={handleTogglePipCollapse}
              className="px-2.5 py-1.5 bg-slate-600 hover:bg-slate-500 text-white rounded text-xs font-bold flex items-center gap-1"
              title={text.expandRemote}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Expand' : 'Развернуть'}
            </button>
            <button
              onClick={() => closePipWindow()}
              className={`p-1 rounded ${isDarkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}
              title={text.closeRemote}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            {isFrozen ? (
              <button
                type="button"
                data-testid="pip-collapsed-next"
                onClick={handleBackToLive}
                className="flex-1 flex items-center justify-center gap-1.5 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs py-2 px-3 rounded-lg transition active:scale-95"
              >
                <span>{text.quickNext} →</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="pip-collapsed-capture"
                onClick={handleQuickCapture}
                disabled={!isCapturingScreen}
                className="flex-1 flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs py-2 px-3 rounded-lg shadow transition active:scale-95"
              >
                <Camera className="w-4 h-4" />
                <span>{text.quickCapture}</span>
              </button>
            )}
            <button
              type="button"
              data-testid="pip-collapsed-reset"
              onClick={isFrozen ? handleDeleteActiveStep : handleUndoLastStep}
              disabled={project.steps.length === 0}
              title={text.quickResetTitle}
              className={`flex items-center justify-center gap-1.5 disabled:opacity-40 font-semibold text-xs py-2 px-3 rounded-lg border transition ${
                isDarkMode
                  ? 'bg-slate-800 hover:bg-rose-900/50 text-rose-300 border-rose-800'
                  : 'bg-white hover:bg-rose-50 text-rose-600 border-rose-300'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{text.quickReset}</span>
            </button>
          </div>
        </div>
      )}
      <div
        className={`flex flex-col select-none ${collapsed ? 'hidden ' : ''}${
          isPip
            ? `h-screen max-h-screen overflow-hidden p-2.5 sm:p-3 ${
                isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-white text-slate-800'
              }`
            : `h-full p-3 rounded-2xl shadow-2xl border ${
                isDarkMode
                  ? 'bg-slate-900 border-slate-700/80 text-slate-100'
                  : 'bg-white border-slate-200 text-slate-800 shadow-xl'
              }`
        }`}
      >
        {/* Header (shrink-0) */}
        <div
          className={`shrink-0 flex items-center justify-between pb-2 mb-1.5 border-b ${
            isDarkMode ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="relative flex h-3 w-3">
              {isCapturingScreen && !isFrozen && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              )}
              <span
                className={`relative inline-flex rounded-full h-3 w-3 ${
                  isFrozen
                    ? 'bg-sky-400 ring-2 ring-sky-500/40'
                    : isCapturingScreen
                    ? 'bg-emerald-500'
                    : 'bg-amber-500'
                }`}
              />
            </span>
            <span
              className={`text-xs font-bold tracking-wide uppercase ${
                isDarkMode ? 'text-slate-200' : 'text-slate-700'
              }`}
            >
              {isFrozen ? (
                <span className="text-sky-500 dark:text-sky-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-500" />
                  {text.frozenModeBadge} #{currentStepNum}
                </span>
              ) : isCapturingScreen ? (
                <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <Radio className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
                  {text.liveModeBadge}
                </span>
              ) : (
                text.waitingBadge
              )}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                isDarkMode
                  ? 'bg-slate-800 text-slate-300 border-slate-700'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              {text.stepsCount} <strong className="text-emerald-600 dark:text-emerald-400">{project.steps.length}</strong>
            </span>

            {/* Language Quick Toggle */}
            <button
              onClick={() => setLang((prev) => (prev === 'en' ? 'ru' : 'en'))}
              className={`px-2 py-0.5 rounded text-[11px] font-bold border transition ${
                isDarkMode
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
              }`}
              title="Switch language (EN / RU)"
            >
              {lang.toUpperCase()}
            </button>

            {/* Finish & Edit Guide button in header for fast exit */}
            {project.steps.length > 0 && (
              <button
                onClick={() => handleOpenEditor()}
                className="px-2 py-0.5 bg-sky-600 hover:bg-sky-500 text-white rounded text-[11px] font-bold shadow transition flex items-center gap-1"
                title={text.finishAndEdit.replace('{n}', String(project.steps.length))}
              >
                <ExternalLink className="w-3 h-3" />
                <span className="hidden sm:inline">{text.openInEditor}</span>
              </button>
            )}

            {isPip && (
              <button
                onClick={handleTogglePipCollapse}
                className={`p-1 rounded transition ${
                  isDarkMode
                    ? 'hover:bg-slate-800 text-slate-400 hover:text-white'
                    : 'hover:bg-slate-100 text-slate-500 hover:text-slate-800'
                }`}
                title={text.collapseRemote}
                data-testid="pip-collapse"
              >
                <Minus className="w-4 h-4" />
              </button>
            )}

            {isPip ? (
              <button
                onClick={() => closePipWindow()}
                className={`p-1 rounded transition ${
                  isDarkMode
                    ? 'hover:bg-slate-800 text-slate-400 hover:text-white'
                    : 'hover:bg-slate-100 text-slate-500 hover:text-slate-800'
                }`}
                title={text.closeRemote}
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => setShowInAppMiniRemote(false)}
                className={`p-1 rounded transition ${
                  isDarkMode
                    ? 'hover:bg-slate-800 text-slate-400 hover:text-white'
                    : 'hover:bg-slate-100 text-slate-500 hover:text-slate-800'
                }`}
                title={text.hideRemote}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {isPip && !resizeHintHidden && (
          <div
            data-testid="resize-hint"
            className={`shrink-0 mb-1.5 flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
              isDarkMode ? 'border-slate-700 bg-slate-900 text-slate-300' : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            <Maximize2 className="w-4 h-4 shrink-0 text-emerald-500" />
            <span className="flex-1">{text.resizeHint}</span>
            <button
              type="button"
              onClick={hideResizeHint}
              className="p-0.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700"
              title={lang === 'en' ? 'Hide this tip' : 'Скрыть подсказку'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {switchHint && isCapturingScreen && (
          <div
            data-testid="switch-hint"
            className={`shrink-0 mb-1.5 rounded-lg border px-3 py-2 text-sm font-semibold ${
              isDarkMode ? 'border-amber-600 bg-amber-950/50 text-amber-200' : 'border-amber-400 bg-amber-50 text-amber-900'
            }`}
          >
            {text.switchHint}
          </div>
        )}

        {/* Item 2: Viewport Area (NO aspect-video! flex-1 with min-h-[140px] so it NEVER overflows) */}
        <div
          ref={pipContainerRef}
          onMouseDown={!isFrozen ? (e) => {
            handleInteractionStart(e.clientX, e.clientY, pipContainerRef.current!, pipVideoRef.current);
          } : undefined}
          onMouseMove={!isFrozen ? (e) => {
            handleInteractionMove(e.clientX, e.clientY, pipContainerRef.current!, pipVideoRef.current);
          } : undefined}
          onMouseUp={!isFrozen ? () => handleInteractionEnd(false) : undefined}
          className={`flex-1 min-h-[140px] w-full relative overflow-hidden flex items-center justify-center rounded-lg border mb-1.5 select-none transition ${
            isDarkMode ? 'bg-slate-900' : 'bg-slate-100'
          } ${
            isFrozen
              ? 'border-sky-500/80 ring-2 ring-sky-500/30'
              : isDarkMode
              ? 'border-slate-800 cursor-crosshair'
              : 'border-slate-300 cursor-crosshair'
          }`}
        >
          {/* Always keep video element alive to prevent stream interruptions */}
          <video
            ref={pipVideoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-contain pointer-events-none ${isFrozen ? 'hidden' : 'block'}`}
          />

          {/* Not recording yet: the first thing the teacher sees in the recorder */}
          {!isFrozen && !isCapturingScreen && (
            <div
              className={`absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 p-4 text-center ${
                isDarkMode ? 'bg-slate-900' : 'bg-slate-50'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <Monitor className="w-10 h-10 text-emerald-500" />
              <h3 className={`text-lg font-bold leading-tight ${isDarkMode ? 'text-slate-100' : 'text-slate-900'}`}>
                {text.chooseTabTitle}
              </h3>
              <p className={`text-sm leading-snug max-w-sm ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                {text.chooseTabDesc}
              </p>
              <button
                type="button"
                data-testid="choose-tab"
                onClick={() => handleStartCapture(false)}
                className="h-12 px-5 flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-base font-bold shadow transition"
              >
                <Video className="w-5 h-5" />
                <span>{text.chooseTabBtn}</span>
              </button>
            </div>
          )}

          {/* Frozen Step Interactive Box & Cursor Editor */}
          {isFrozen && activeStep && assetUrls[activeStep.screenshotId] && (
            <div className="relative w-full h-full flex items-center justify-center">
              <InteractiveBoxEditor
                imageUrl={assetUrls[activeStep.screenshotId]}
                fitContainerHeight={true}
                box={activeStep.box}
                cursorPos={activeStep.cursorPos || computeDefaultCursorPos(activeStep.box)}
                stepNumber={currentStepNum}
                actionType={activeStep.act}
                uiLang={lang}
                blurBoxes={lastCapturedScreenshot?.blurBoxes}
                globalBlurBoxes={project.globalBlurBoxes}
                maskBoxes={lastCapturedScreenshot?.maskBoxes}
                onChangeBoxAndCursor={handleStepBoxAndCursorChange}
                onDrawComplete={handleBoxDrawComplete}
                onRemoveBlurBox={handleRemoveBlurBox}
                onUpdateBlurBox={handleUpdateBlurBox}
                drawMode={drawMode === 'blur' ? 'blur' : 'target'}
              />

              {/* Frozen Badge Banner */}
              <div className="absolute top-2 left-2 bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-md backdrop-blur flex items-center gap-1.5 pointer-events-none z-30">
                <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                <span>{text.stepCapturedTitle.replace('{n}', String(currentStepNum))}</span>
              </div>
            </div>
          )}

          {/* Current Dragging Selection Overlay for Live Stream */}
          {!isFrozen && renderSelectionOverlay(currentBox, pipContainerRef.current, pipVideoRef.current)}

          {/* Hover Helper Tip Pill for Live Stream */}
          {!isFrozen && (
            <div className="absolute bottom-2 inset-x-2 flex justify-center pointer-events-none opacity-0 hover:opacity-100 transition">
              <span
                className={`text-[10px] px-2 py-0.5 rounded shadow border ${
                  isDarkMode
                    ? 'bg-slate-900/95 text-slate-200 border-slate-700'
                    : 'bg-white/95 text-slate-700 border-slate-300'
                }`}
              >
                {text.livePreviewHint}
              </span>
            </div>
          )}
        </div>

        {/* Item 3: Frozen Frame Mouse Mode Switcher & Blur Toolbar (shrink-0) */}
        {isFrozen && (
          <div
            className={`shrink-0 flex items-center justify-between gap-1.5 p-1.5 rounded-lg border mb-1.5 text-xs ${
              isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => setDrawMode('shoot')}
                className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition ${
                  drawMode === 'shoot'
                    ? 'bg-rose-600 text-white border-rose-500 shadow-sm'
                    : isDarkMode
                    ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
                title={text.modeTarget}
              >
                <Square className="w-3 h-3" />
                <span className="font-semibold">{lang === 'en' ? 'Target Box' : 'Рамка шага'}</span>
              </button>

              <button
                type="button"
                onClick={() => setDrawMode('blur')}
                className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition ${
                  drawMode === 'blur'
                    ? 'bg-amber-600 text-white border-amber-500 shadow-sm ring-2 ring-amber-400/50'
                    : isDarkMode
                    ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
                title={text.drawBlurBox}
              >
                <Shield className="w-3 h-3 text-amber-400" />
                <span className="font-semibold">{text.drawBlurBox}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDrawMode('add_step_same_frame');
                  showBanner(lang === 'en' ? 'Drag on the frozen frame to add another box' : 'Обведите область на этом кадре для второго шага');
                }}
                className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition ${
                  drawMode === 'add_step_same_frame'
                    ? 'bg-sky-600 text-white border-sky-500 shadow-sm'
                    : isDarkMode
                    ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
                title={text.anotherStepOnFrame}
              >
                <Plus className="w-3 h-3 text-sky-400" />
                <span>{lang === 'en' ? '+ Step' : '+ Шаг'}</span>
              </button>
            </div>

            {/* Blur helpers (Undo / Clear) */}
            {blurBoxesCount > 0 && (
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-amber-500 dark:text-amber-400 font-bold px-1">
                  {text.blursCount.replace('{n}', String(blurBoxesCount))}
                </span>
                <button
                  type="button"
                  onClick={handleUndoLastBlur}
                  className={`p-1 rounded border transition ${
                    isDarkMode
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                      : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                  }`}
                  title={text.undoBlur}
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={handleClearAllBlurs}
                  className="p-1 bg-rose-600/10 hover:bg-rose-600 hover:text-white text-rose-500 rounded border border-rose-500/30 transition text-[10px] font-bold"
                  title={text.clearBlurs}
                >
                  🗑️
                </button>
              </div>
            )}
          </div>
        )}

        {/* Step Configuration Controls when Step is Frozen (shrink-0) */}
        {activeStep && (
          <div
            className={`shrink-0 flex flex-col gap-1.5 p-2 rounded-lg border mb-1.5 ${
              isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}
          >
            {/* Action Chips */}
            <div className="grid grid-cols-6 gap-1">
              {ACTION_PRESETS.map((preset) => {
                const isSelected = activeActionType === preset.act;
                const label = ACTION_DEFAULTS[lang][preset.act].label;
                return (
                  <button
                    key={preset.act}
                    type="button"
                    onClick={() => handleUpdateStepAction(preset.act)}
                    className={`flex items-center justify-center gap-1 py-1 px-1 rounded text-[11px] font-semibold border transition ${
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                        : isDarkMode
                        ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {preset.act === 'click' && <MousePointer className="w-2.5 h-2.5" />}
                    {preset.act === 'type' && <Type className="w-2.5 h-2.5" />}
                    {preset.act === 'select' && <ListFilter className="w-2.5 h-2.5" />}
                    {preset.act === 'look' && <Eye className="w-2.5 h-2.5" />}
                    {preset.act === 'scroll' && <ArrowDown className="w-2.5 h-2.5" />}
                    {preset.act === 'drag' && <Move className="w-2.5 h-2.5" />}
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Item 1: ONLY ONE instruction input field (Never strips space, never overwritten while typing) */}
            <div className="relative flex items-center">
              <textarea
                ref={pipInstructionInputRef}
                rows={2}
                value={instructionText}
                onChange={(e) => handleInstructionChange(e.target.value)}
                placeholder={text.instructionPlaceholder}
                className={`w-full border rounded-md px-2.5 py-1.5 text-xs transition focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none ${
                  isDarkMode
                    ? 'bg-slate-950 border-slate-700 text-white placeholder-slate-500 focus:border-emerald-500'
                    : 'bg-white border-slate-300 text-slate-800 placeholder-slate-400 focus:border-emerald-500'
                }`}
              />
            </div>
          </div>
        )}

        {/* Primary Action Button Bar (shrink-0) */}
        <div className="shrink-0 mb-1.5">
          {isFrozen ? (
            <div className="flex flex-col gap-1.5">
              {/* Big Green Save & Next Step Button */}
              <button
                type="button"
                onClick={() => {
                  setPipViewMode('live');
                  setActiveStepId(null);
                  setLiveTranscript('');
                  setDrawMode('shoot');
                }}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs py-2 px-3 rounded-lg shadow-lg shadow-emerald-950/30 transition transform active:scale-95"
              >
                <span>{text.saveAndNext}</span>
              </button>
              <button
                type="button"
                data-testid="discard-step"
                onClick={handleDeleteActiveStep}
                className={`w-full flex items-center justify-center gap-1.5 font-semibold text-xs py-1.5 px-3 rounded-lg border transition ${
                  isDarkMode
                    ? 'bg-slate-800 hover:bg-rose-900/50 text-rose-300 border-rose-800'
                    : 'bg-white hover:bg-rose-50 text-rose-600 border-rose-300'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{text.discardStep}</span>
              </button>
            </div>
          ) : !isCapturingScreen ? null : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleSnapAndFreeze}
                disabled={!isCapturingScreen}
                className="flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs py-2 px-3 rounded-lg shadow-lg shadow-emerald-950/30 transition transform active:scale-95"
              >
                <Scissors className="w-4 h-4" />
                <span>{text.snapAndDraw}</span>
              </button>

              <button
                type="button"
                onClick={handleCaptureFullFrame}
                disabled={!isCapturingScreen}
                className={`flex items-center justify-center gap-1.5 disabled:opacity-50 font-medium text-xs py-2 px-2.5 rounded-lg border transition ${
                  isDarkMode
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                }`}
              >
                <Camera className="w-4 h-4 text-emerald-500" />
                <span>{text.snapFullFrame}</span>
              </button>
              {project.steps.length > 0 && (
                <button
                  type="button"
                  data-testid="undo-last-step"
                  onClick={handleUndoLastStep}
                  className={`col-span-2 flex items-center justify-center gap-1.5 font-semibold text-xs py-1.5 px-3 rounded-lg border transition ${
                    isDarkMode
                      ? 'bg-slate-800 hover:bg-rose-900/50 text-rose-300 border-rose-800'
                      : 'bg-white hover:bg-rose-50 text-rose-600 border-rose-300'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{text.undoLastStep} ({project.steps.length})</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Backup to file: manual button + autosave status (shrink-0) */}
        <div className="shrink-0 flex items-center gap-2 mb-1.5">
          <button
            type="button"
            data-testid="backup-save"
            onClick={() => void runBackup(true)}
            title={text.backupSaveTitle}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition ${
              isDarkMode
                ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
            }`}
          >
            <Save className="w-3.5 h-3.5 text-emerald-500" />
            <span>{text.backupSave}</span>
          </button>
          <span
            data-testid="backup-status"
            className={`text-[11px] truncate ${
              backup.state === 'ready' && backup.at
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {backupLabel()}
          </span>
        </div>

        {/* Voice Dictation Bar (shrink-0) */}
        <div
          className={`shrink-0 flex items-center gap-2 p-1.5 rounded-lg border mb-1.5 ${
            isDarkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={handleToggleVoice}
            className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs font-semibold transition ${
              isVoiceActive
                ? 'bg-rose-600 text-white animate-pulse shadow-[0_0_12px_rgba(225,29,72,0.5)]'
                : isDarkMode
                ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300'
            }`}
            title="Web Speech API Dictation"
          >
            {isVoiceActive ? <Mic className="w-3.5 h-3.5 text-white" /> : <MicOff className="w-3.5 h-3.5 text-slate-400" />}
            <span>{isVoiceActive ? text.listening : text.voice}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleVoiceLang}
            className={`px-1.5 py-1 rounded text-[10px] font-bold border transition ${
              isDarkMode
                ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
            }`}
            title="Toggle Voice Language (EN / RU)"
          >
            {voiceLang === 'ru-RU' ? 'RU' : 'EN'}
          </button>

          <div
            className={`flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-[11px] ${
              isDarkMode ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            {liveTranscript || (isVoiceActive ? text.listening : text.voicePrompt)}
          </div>
        </div>

                {/* Auto mode: a step is saved by itself when the screen changes (live view only) */}
        {!isFrozen && isCapturingScreen && (
          <div
            data-testid="auto-row"
            className={`shrink-0 mb-1.5 flex items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-xs ${
              autoMode
                ? isDarkMode ? 'border-emerald-600 bg-emerald-950/40' : 'border-emerald-500 bg-emerald-50'
                : isDarkMode ? 'border-slate-800 bg-slate-900/90' : 'border-slate-200 bg-slate-50'
            }`}
          >
            <button
              type="button"
              data-testid="auto-toggle"
              onClick={() => setAutoMode((v) => !v)}
              className={`px-2.5 py-1 rounded font-bold transition ${
                autoMode ? 'bg-emerald-600 text-white' : isDarkMode ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
              }`}
              title={
                lang === 'en'
                  ? 'Saves a step by itself when the screen changes and stays still. Set the highlight later in the editor.'
                  : 'Сохраняет шаг сам, когда экран меняется и замирает. Подсветку потом выставите в редакторе.'
              }
            >
              {autoMode ? (lang === 'en' ? 'Auto: ON' : 'Авто: ВКЛ') : lang === 'en' ? 'Auto' : 'Авто'}
            </button>
            <label className="flex items-center gap-1 text-[11px] opacity-90">
              <span>{lang === 'en' ? 'Pause' : 'Пауза'}</span>
              <select
                value={autoPauseMs}
                onChange={(e) => setAutoPauseMs(Number(e.target.value))}
                className={`rounded border px-1 py-0.5 ${isDarkMode ? 'bg-slate-950 border-slate-700' : 'bg-white border-slate-300'}`}
                title={lang === 'en' ? 'How long the screen must stay still before a step is saved' : 'Сколько экран должен стоять неподвижно, чтобы сохранился шаг'}
              >
                <option value={500}>0.5 s</option>
                <option value={1000}>1 s</option>
                <option value={2000}>2 s</option>
              </select>
            </label>
            {autoMode && (
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {lang === 'en' ? 'saved' : 'сохранено'}: {autoCount}
              </span>
            )}
          </div>
        )}

        {/* Footer Controls (shrink-0) */}
        <div
          className={`shrink-0 mt-auto flex items-center justify-between pt-1.5 border-t ${
            isDarkMode ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {project.steps.length > 0 && (
              <button
                type="button"
                onClick={() => handleOpenEditor()}
                className="flex items-center gap-1 text-xs text-sky-600 dark:text-sky-400 hover:underline font-bold transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{text.finishAndEdit.replace('{n}', String(project.steps.length))}</span>
              </button>
            )}

            {activeStep && (
              <button
                type="button"
                onClick={handleDeleteActiveStep}
                className="flex items-center gap-1 text-[11px] text-rose-500 hover:text-rose-600 font-medium transition ml-1"
                title={text.deleteStep}
              >
                <Trash2 className="w-3 h-3" />
                <span>{lang === 'en' ? 'Delete' : 'Удалить'}</span>
              </button>
            )}
          </div>

          {isCapturingScreen && (
            <button
              type="button"
              onClick={handleStopCapture}
              className="flex items-center gap-1 text-[11px] text-rose-500 hover:text-rose-600 font-medium transition"
            >
              <VideoOff className="w-3.5 h-3.5" />
              <span>{text.finishCapture}</span>
            </button>
          )}
        </div>
      </div>
      </>
    );
  };

  return (
    <div
      className={`flex flex-col h-full select-none ${
        isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-800'
      }`}
    >
      {/* Top Banner Alert if active */}
      {bannerMessage && (
        <div className="bg-emerald-600 text-white text-xs font-semibold px-4 py-2 flex items-center justify-between shadow-md transition-all">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-200 animate-spin" />
            <span>{bannerMessage}</span>
          </div>
          <button onClick={() => setBannerMessage(null)} className="p-0.5 hover:bg-emerald-700 rounded">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Prominent 2-step recording flow */}
      {(() => {
        const pipOpen = !!pipWindow || showInAppMiniRemote;
        const currentStep = !isCapturingScreen ? 1 : 2;
        const done = [isCapturingScreen, false];
        const pipSupported = isPipSupported();
        const secondaryBtn = `flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition ${
          isDarkMode
            ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
        }`;
        const cardClass = (n: number) =>
          `relative flex flex-col gap-1.5 rounded-xl border-2 p-3 transition ${
            currentStep === n
              ? isDarkMode
                ? 'border-emerald-500 bg-emerald-500/10 shadow-lg shadow-emerald-950/30'
                : 'border-emerald-500 bg-emerald-50 shadow-md'
              : isDarkMode
              ? 'border-slate-800 bg-slate-900'
              : 'border-slate-200 bg-white'
          }`;
        const badge = (n: number) => (
          <span
            className={`flex items-center justify-center w-10 h-10 rounded-full text-xl font-extrabold shrink-0 ${
              done[n - 1]
                ? 'bg-emerald-600 text-white'
                : currentStep === n
                ? 'bg-emerald-500 text-white'
                : isDarkMode
                ? 'bg-slate-800 text-slate-300'
                : 'bg-slate-200 text-slate-600'
            }`}
          >
            {done[n - 1] ? <Check className="w-6 h-6" strokeWidth={3} /> : n}
          </span>
        );
        const titleClass = `text-lg font-bold leading-tight ${isDarkMode ? 'text-slate-100' : 'text-slate-900'}`;
        const descClass = `text-[15px] leading-snug ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`;
        const bigBtn =
          'mt-auto w-full h-12 flex items-center justify-center gap-2 rounded-lg text-base font-bold transition disabled:opacity-50 disabled:cursor-not-allowed';
        const waitingInRecorder = !isCapturingScreen && !!pipWindow;
        return (
          <section
            className={`px-4 pt-3 pb-2 border-b ${
              isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Step 1: one action opens the recorder, the tab is chosen inside it */}
              <div className={cardClass(1)}>
                <div className="flex items-center gap-3">
                  {badge(1)}
                  <h3 className={titleClass}>{text.flow1Title}</h3>
                </div>
                <p className={descClass}>{text.flow1Desc}</p>
                {!isCapturingScreen ? (
                  <button
                    data-testid="start-recording"
                    onClick={handleStartRecording}
                    className={`${bigBtn} ${
                      waitingInRecorder
                        ? 'bg-sky-600 hover:bg-sky-500 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow'
                    }`}
                  >
                    <Video className="w-5 h-5" />
                    <span>{waitingInRecorder ? text.recorderWaiting : text.startRecording}</span>
                  </button>
                ) : (
                  <div className="mt-auto flex gap-2">
                    <div
                      className={`flex-1 h-12 flex items-center justify-center gap-2 rounded-lg border text-base font-bold ${
                        isDarkMode
                          ? 'border-emerald-700 text-emerald-300 bg-emerald-950/40'
                          : 'border-emerald-300 text-emerald-700 bg-emerald-50'
                      }`}
                    >
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                      </span>
                      <span>{text.flowSharing}</span>
                      {videoResolution && (
                        <span className="font-mono text-xs font-normal opacity-80">
                          {videoResolution.width}×{videoResolution.height}
                        </span>
                      )}
                    </div>
                    {!pipOpen && (
                      <button
                        onClick={handleTogglePip}
                        className="h-12 px-4 flex items-center justify-center gap-2 rounded-lg text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow transition"
                      >
                        <Square className="w-4 h-4" />
                        <span>{text.showRecorder}</span>
                      </button>
                    )}
                  </div>
                )}
                {!pipSupported && (
                  <p className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>{text.flowNoPip}</p>
                )}
              </div>

              {/* Step 2 */}
              <div className={cardClass(2)}>
                <div className="flex items-center gap-3">
                  {badge(2)}
                  <h3 className={titleClass}>{text.flow2Title}</h3>
                </div>
                <p className={descClass}>{text.flow2Desc}</p>
                <div
                  className={`mt-auto w-full h-12 flex items-center justify-center gap-2 rounded-lg border text-sm font-semibold ${
                    isDarkMode
                      ? 'border-slate-700 bg-slate-950/60 text-slate-300'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  <Scissors className="w-5 h-5 text-emerald-500" />
                  <span>{text.flow2Badge}</span>
                </div>
              </div>
            </div>
            {/* Secondary controls */}
            <div className="flex flex-wrap items-center gap-2 mt-2">
              {isCapturingScreen && (
                <>
                  <button
                    onClick={handleStopCapture}
                    className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs px-3 py-2 rounded-lg transition"
                  >
                    <VideoOff className="w-4 h-4" />
                    <span>{text.stopCapture}</span>
                  </button>
                  <button onClick={handleRestartCapture} className={secondaryBtn} title={text.changeSource}>
                    <RefreshCw className="w-3.5 h-3.5 text-amber-500" />
                    <span>{text.changeSource}</span>
                  </button>
                </>
              )}

              <div className="flex-1" />

              <button
                onClick={handleToggleVoice}
                className={
                  isVoiceActive
                    ? 'flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition bg-rose-600 text-white border-rose-500 animate-pulse'
                    : secondaryBtn
                }
                title={text.voiceTip}
              >
                {isVoiceActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4 text-slate-400" />}
                <span>{isVoiceActive ? text.listening : text.voice}</span>
              </button>

              <button
                onClick={() => {
                  const next = lang === 'en' ? 'ru' : 'en';
                  setLang(next);
                  setVoiceLang(next === 'ru' ? 'ru-RU' : 'en-US');
                }}
                className={secondaryBtn}
                title={text.langTip}
              >
                {lang.toUpperCase()}
              </button>

              <label className={`${secondaryBtn} cursor-pointer`}>
                <Upload className="w-4 h-4 text-emerald-500" />
                <span>{text.uploadImage}</span>
                <input type="file" accept="image/*" multiple onChange={handleFileInputChange} className="hidden" />
              </label>
            </div>
          </section>
        );
      })()}

      {/* Main Workspace Body */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
        {/* Live Video Canvas Area */}
        <div
          className={`flex-1 flex flex-col relative p-4 overflow-y-auto ${
            isDarkMode ? 'bg-slate-950' : 'bg-slate-50'
          }`}
        >
          {/* Action Mode Toolbar */}
          {isCapturingScreen && (
            <div className="flex items-center justify-between pb-3">
              <div className="flex items-center gap-2">
                <span
                  className={`text-xs font-semibold uppercase tracking-wider ${
                    isDarkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  {text.selectionMode}
                </span>

                <button
                  onClick={() => setDrawMode('shoot')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition ${
                    drawMode === 'shoot'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : isDarkMode
                      ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>{text.modeShoot}</span>
                </button>

                <button
                  onClick={() => setDrawMode('add_step_same_frame')}
                  disabled={!lastCapturedScreenshot}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium disabled:opacity-40 transition ${
                    drawMode === 'add_step_same_frame'
                      ? 'bg-sky-600 text-white shadow-sm'
                      : isDarkMode
                      ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                  title="Add another highlight box to the current screenshot"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{text.modeSameFrame}</span>
                </button>

                <button
                  onClick={() => setDrawMode('blur')}
                  disabled={!lastCapturedScreenshot}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium disabled:opacity-40 transition ${
                    drawMode === 'blur'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : isDarkMode
                      ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                  title="Blur sensitive private areas"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>{text.modeBlur}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleSnapAndFreeze}
                  disabled={!isCapturingScreen}
                  className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-md text-xs font-semibold shadow transition"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>{text.snapAndDraw}</span>
                </button>

                <button
                  onClick={handleCaptureFullFrame}
                  disabled={!isCapturingScreen}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium border disabled:opacity-40 transition ${
                    isDarkMode
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                      : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{text.snapFullFrame}</span>
                </button>
              </div>
            </div>
          )}

          {/* Interactive Screen Container */}
          <div
            ref={containerRef}
            onMouseDown={isCapturingScreen ? (e) => {
              handleInteractionStart(e.clientX, e.clientY, containerRef.current!, videoRef.current);
            } : undefined}
            onMouseMove={isCapturingScreen ? (e) => {
              handleInteractionMove(e.clientX, e.clientY, containerRef.current!, videoRef.current);
            } : undefined}
            onMouseUp={isCapturingScreen ? () => handleInteractionEnd(false) : undefined}
            className={`flex-1 relative rounded-xl border overflow-hidden flex items-center justify-center select-none min-h-[380px] ${
              isDarkMode
                ? 'bg-slate-900 border-slate-800'
                : 'bg-slate-100 border-slate-200 shadow-inner'
            } ${
              isCapturingScreen ? 'cursor-crosshair' : ''
            } ${
              drawMode === 'blur'
                ? 'ring-2 ring-amber-500/50'
                : drawMode === 'add_step_same_frame'
                ? 'ring-2 ring-sky-500/50'
                : ''
            }`}
          >
            {isCapturingScreen ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-contain pointer-events-none"
              />
            ) : lastCapturedScreenshot && assetUrls[lastCapturedScreenshot.id] ? (
              <div className="relative w-full h-full flex flex-col items-center justify-center">
                <InteractiveBoxEditor
                  imageUrl={assetUrls[lastCapturedScreenshot.id]}
                  fitContainerHeight={true}
                  box={activeStep?.box || null}
                  cursorPos={activeStep?.cursorPos || (activeStep?.box ? computeDefaultCursorPos(activeStep.box) : null)}
                  stepNumber={activeStepIndex >= 0 ? activeStepIndex + 1 : undefined}
                  actionType={activeStep?.act}
                  uiLang={lang}
                  blurBoxes={lastCapturedScreenshot?.blurBoxes}
                  globalBlurBoxes={project.globalBlurBoxes}
                  maskBoxes={lastCapturedScreenshot?.maskBoxes}
                  onChangeBoxAndCursor={handleStepBoxAndCursorChange}
                  onDrawComplete={handleBoxDrawComplete}
                  onRemoveBlurBox={handleRemoveBlurBox}
                  onUpdateBlurBox={handleUpdateBlurBox}
                  drawMode={drawMode === 'blur' ? 'blur' : 'target'}
                />

                {/* Helpful Tip Hint Pill */}
                {activeStep && (
                  <div
                    className={`absolute bottom-3 backdrop-blur border text-xs px-3 py-1.5 rounded-lg flex items-center gap-2 pointer-events-none shadow-lg z-30 ${
                      isDarkMode
                        ? 'bg-slate-900/90 border-slate-700 text-amber-300'
                        : 'bg-white/90 border-slate-200 text-amber-600'
                    }`}
                  >
                    <span>{text.boxEditorHint}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-6 text-center gap-3 max-w-md">
                <Monitor className={`w-12 h-12 ${isDarkMode ? 'text-slate-600' : 'text-slate-300'}`} />
                <p className={`text-base ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {text.previewIdle}
                </p>
                <p className={`text-xs flex items-center gap-2 ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>
                  <Upload className="w-3.5 h-3.5" />
                  <span>{text.orPasteImages}</span>
                </p>
              </div>
            )}

            {/* Current Drawing Box Overlay */}
            {renderSelectionOverlay(currentBox, containerRef.current, videoRef.current)}

            {/* Draw mode indicator pill */}
            {isCapturingScreen && (
              <div
                className={`absolute bottom-3 left-3 backdrop-blur border text-xs px-3 py-1.5 rounded-lg flex items-center gap-2 pointer-events-none shadow-lg ${
                  isDarkMode
                    ? 'bg-slate-900/90 border-slate-700 text-slate-300'
                    : 'bg-white/90 border-slate-300 text-slate-700'
                }`}
              >
                <Scissors className="w-3.5 h-3.5 text-emerald-500" />
                <span>
                  {drawMode === 'shoot' && (lang === 'en' ? 'Click & drag mouse across any button on preview to Snap & Highlight' : 'Зажмите мышь и выделите кнопку на превью')}
                  {drawMode === 'add_step_same_frame' && (lang === 'en' ? 'Drag over the next button on this frame' : 'Выделите вторую область на текущем кадре')}
                  {drawMode === 'blur' && (lang === 'en' ? 'Drag across area to apply blur' : 'Выделите область, которую нужно замазать (Blur)')}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar: Quick Step Editor / Comments Panel */}
        <div
          className={`w-full lg:w-96 border-l flex flex-col overflow-y-auto ${
            isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          {activeStep ? (
            <div className="p-4 flex flex-col gap-4">
              <div
                className={`flex items-center justify-between pb-2 border-b ${
                  isDarkMode ? 'border-slate-800' : 'border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-bold px-2 py-0.5 rounded-full">
                    {lang === 'en' ? `Step #${activeStepIndex + 1}` : `Шаг #${activeStepIndex + 1}`}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      isDarkMode ? 'text-slate-300' : 'text-slate-700'
                    }`}
                  >
                    {text.quickComment}
                  </span>
                </div>

                <button
                  onClick={() => setActiveStepId(null)}
                  className={`p-1 rounded transition ${
                    isDarkMode
                      ? 'hover:bg-slate-800 text-slate-400 hover:text-white'
                      : 'hover:bg-slate-100 text-slate-500 hover:text-slate-800'
                  }`}
                  title="Close panel"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Step Mini Thumbnail */}
              {assetUrls[activeStep.screenshotId] && (
                <div
                  className={`relative w-full aspect-video rounded-lg overflow-hidden border ${
                    isDarkMode ? 'border-slate-700 bg-slate-950' : 'border-slate-300 bg-slate-100'
                  }`}
                >
                  <img
                    src={assetUrls[activeStep.screenshotId]}
                    alt="Step preview"
                    className="w-full h-full object-cover opacity-90"
                  />
                  {/* Highlight active step box */}
                  <div
                    className="absolute border-2 border-rose-500 bg-rose-500/30 shadow-[0_0_8px_rgba(244,63,94,0.8)]"
                    style={{
                      left: `${activeStep.box.x}%`,
                      top: `${activeStep.box.y}%`,
                      width: `${activeStep.box.w}%`,
                      height: `${activeStep.box.h}%`,
                    }}
                  />
                </div>
              )}

              {/* Action Preset Chips */}
              <div>
                <label
                  className={`text-[11px] font-semibold uppercase tracking-wider block mb-1.5 ${
                    isDarkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  {text.actionType}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {ACTION_PRESETS.map((preset) => {
                    const isSelected = activeActionType === preset.act;
                    const label = ACTION_DEFAULTS[lang][preset.act].label;
                    return (
                      <button
                        key={preset.act}
                        onClick={() => handleUpdateStepAction(preset.act)}
                        className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-md text-xs font-medium border transition ${
                          isSelected
                            ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                            : isDarkMode
                            ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {preset.act === 'click' && <MousePointer className="w-3 h-3" />}
                        {preset.act === 'type' && <Type className="w-3 h-3" />}
                        {preset.act === 'select' && <ListFilter className="w-3 h-3" />}
                        {preset.act === 'look' && <Eye className="w-3 h-3" />}
                        {preset.act === 'scroll' && <ArrowDown className="w-3 h-3" />}
                        {preset.act === 'drag' && <Move className="w-3 h-3" />}
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Item 1: ONLY ONE instruction input field (Never strips space, never overwritten while typing) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    className={`text-[11px] font-semibold uppercase tracking-wider block ${
                      isDarkMode ? 'text-slate-400' : 'text-slate-600'
                    }`}
                  >
                    {text.instruction}
                  </label>
                  <button
                    onClick={handleToggleVoice}
                    className={`flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded transition ${
                      isVoiceActive
                        ? 'bg-rose-600 text-white animate-pulse'
                        : isDarkMode
                        ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Mic className="w-3 h-3" />
                    <span>{isVoiceActive ? text.listening : text.voice}</span>
                  </button>
                </div>
                <textarea
                  ref={sidebarInstructionInputRef}
                  rows={2}
                  value={instructionText}
                  onChange={(e) => handleInstructionChange(e.target.value)}
                  placeholder={text.instructionPlaceholder}
                  className={`w-full border rounded-lg p-2.5 text-xs transition focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none font-sans ${
                    isDarkMode
                      ? 'bg-slate-950 border-slate-700 text-white placeholder-slate-500 focus:border-emerald-500'
                      : 'bg-white border-slate-300 text-slate-800 placeholder-slate-400 focus:border-emerald-500'
                  }`}
                />
              </div>

              {/* Quick Actions Footer */}
              <div
                className={`pt-2 border-t flex flex-col gap-2 ${
                  isDarkMode ? 'border-slate-800' : 'border-slate-200'
                }`}
              >
                <button
                  onClick={() => {
                    setActiveStepId(null);
                    setPipViewMode('live');
                    setDrawMode('shoot');
                  }}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs py-2 rounded-lg transition flex items-center justify-center gap-1.5 shadow"
                >
                  <Check className="w-4 h-4" />
                  <span>{text.saveAndNext}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenEditor()}
                    className={`flex-1 font-medium text-xs py-2 rounded-lg border transition flex items-center justify-center gap-1.5 ${
                      isDarkMode
                        ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                    }`}
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-sky-500" />
                    <span>{text.finishAndEdit.replace('{n}', String(project.steps.length))}</span>
                  </button>

                  <button
                    onClick={handleDeleteActiveStep}
                    className={`p-2 rounded-lg border transition ${
                      isDarkMode
                        ? 'bg-slate-800 hover:bg-rose-900/40 text-slate-400 hover:text-rose-300 border-slate-700'
                        : 'bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 border-slate-300'
                    }`}
                    title={text.deleteStep}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 flex flex-col items-center justify-center text-center my-auto">
              <div
                className={`p-3 rounded-full border mb-3 text-emerald-500 ${
                  isDarkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-100 border-slate-200'
                }`}
              >
                <Scissors className="w-6 h-6" />
              </div>
              <h4
                className={`text-sm font-semibold mb-1 ${
                  isDarkMode ? 'text-slate-200' : 'text-slate-800'
                }`}
              >
                {text.stepEmptyPromptTitle}
              </h4>
              <p
                className={`text-xs max-w-xs mb-3 ${
                  isDarkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                {text.stepEmptyPromptDesc}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Timeline Gallery of Captured Steps */}
      <footer
        className={`h-28 px-4 py-2 flex items-center gap-3 overflow-x-auto border-t ${
          isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <div
          className={`flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider shrink-0 pr-2 border-r ${
            isDarkMode ? 'text-slate-400 border-slate-800' : 'text-slate-500 border-slate-200'
          }`}
        >
          <Layers className="w-4 h-4 text-emerald-500" />
          <span>{text.timelineTitle} ({project.steps.length})</span>
        </div>

        {project.steps.length === 0 ? (
          <div
            className={`text-xs italic ${
              isDarkMode ? 'text-slate-500' : 'text-slate-400'
            }`}
          >
            {text.noStepsYet}
          </div>
        ) : (
          project.steps.map((step, idx) => {
            const isSelected = activeStepId === step.id;
            const imgUrl = assetUrls[step.screenshotId];
            return (
              <div
                key={step.id}
                onClick={() => {
                  setActiveStepId(step.id);
                  setPipViewMode('frozen');
                }}
                className={`relative shrink-0 w-32 h-20 rounded-lg overflow-hidden border cursor-pointer transition transform hover:scale-105 ${
                  isSelected
                    ? 'border-emerald-500 ring-2 ring-emerald-500/50 shadow-md'
                    : isDarkMode
                    ? 'border-slate-700 bg-slate-950 hover:border-slate-500'
                    : 'border-slate-200 bg-slate-100 hover:border-slate-400'
                }`}
              >
                {imgUrl ? (
                  <img src={imgUrl} alt={`Step ${idx + 1}`} className="w-full h-full object-cover" />
                ) : (
                  <div
                    className={`w-full h-full flex items-center justify-center text-[10px] ${
                      isDarkMode ? 'bg-slate-800 text-slate-500' : 'bg-slate-200 text-slate-400'
                    }`}
                  >
                    {text.photoStep}#{idx + 1}
                  </div>
                )}

                {/* Box highlight on thumbnail */}
                <div
                  className="absolute border border-rose-500 bg-rose-500/20"
                  style={{
                    left: `${step.box.x}%`,
                    top: `${step.box.y}%`,
                    width: `${step.box.w}%`,
                    height: `${step.box.h}%`,
                  }}
                />

                {/* Step badge */}
                <div className="absolute top-1 left-1 bg-slate-950/80 backdrop-blur text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow">
                  #{idx + 1}
                </div>

                {/* Action icon badge */}
                <div className="absolute bottom-1 right-1 bg-slate-950/80 backdrop-blur p-1 rounded text-emerald-400">
                  {step.act === 'click' && <MousePointer className="w-2.5 h-2.5" />}
                  {step.act === 'type' && <Type className="w-2.5 h-2.5" />}
                  {step.act === 'select' && <ListFilter className="w-2.5 h-2.5" />}
                  {step.act === 'look' && <Eye className="w-2.5 h-2.5" />}
                  {step.act === 'scroll' && <ArrowDown className="w-2.5 h-2.5" />}
                  {step.act === 'drag' && <Move className="w-2.5 h-2.5" />}
                </div>
              </div>
            );
          })
        )}
      </footer>

      {/* Picture-in-Picture Portal (Real OS Window Always-On-Top) */}
      {pipWindow && createPortal(renderRemoteControls(true), pipWindow.document.body)}

      {/* Fallback In-App Mini Remote Widget */}
      {showInAppMiniRemote && !pipWindow && (
        <div className="fixed bottom-6 right-6 w-96 h-[560px] z-50 shadow-2xl animate-in fade-in slide-in-from-bottom-4">
          {renderRemoteControls(false)}
        </div>
      )}
    </div>
  );
};
