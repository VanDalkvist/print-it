# EXP-DESIGN-001 — внимание и композиция

Статус: PROTOTYPES_REVIEWED; выбор владельца PENDING. Цель: самостоятельно распечатать одну картинку. Одинаковый синтетический fixture, одна картинка, выбор/замена, предпросмотр, переход в системную печать. Реальная печать в макете отключена.

- A: вертикальный лист, основной шаг внизу, вторичная команда рядом.
- B: лист слева, действия справа; в узком окне переход в вертикальную композицию.
- C: лист в центре, компактная нижняя группа команд рядом с листом.

Состояния: готово, пусто, ошибка импорта, ссылка, имитация системного диалога/отмена. Проверки: 1024x768 и 768x1024, доступность главного действия, отсутствие скролла в базовом состоянии, отсутствие повторной отправки, клавиатура, пустой/ошибочный сценарий. Визуальный выбор владельца до production UI. UI-PROMOTION-001: перенос композиции, реализация по каноническим ролям и native patterns; стили макета disposable.

## Источники
- Vanya UI fa1e83188fcac5bf6f2b5634b0125ca4c7d4c2d1: DESIGN.md, skills/vanya-ui/SKILL.md, docs/patterns/ui-feature-pipeline.md, docs/composition/working-surfaces.md, docs/patterns/interaction-states.md, docs/patterns/action-feedback.md, docs/patterns/regression-gate.md, docs/patterns/publication-safety.md, src/index.ts, src/tokens.css (изучены применимые выдержки). Один prominent, quiet вторичные действия, воздух, устойчивые роли. Нативный Android адаптер отсутствует в текущем проекте; веб-компоненты напрямую не подключены.
- [Linear design refresh](https://linear.app/now/behind-the-latest-design-refresh): стабильность расположения команд и меньший визуальный шум.
- [Apple HIG Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons): главное действие визуально выделено.
- [Android adaptive layouts](https://developer.android.com/design/ui/mobile/guides/layout-and-content/adapt-layout): композиция адаптируется к ширине.
- [Android accessibility](https://developer.android.com/guide/topics/ui/accessibility/apps): touch target >=48dp.

Публичный репозиторий: только синтетические fixtures. Проверки UI-01–14 и VUI CLI: полная нативная проверка NOT_VERIFIED, выбор композиции PENDING. Baseline: 4d471fc4efbf05cb5674042104393192759a9875, native screenshot BLOCKED (сборка упала). Архитектурный и продуктовый гейты Android отдельно.

## Результат

- [Интерактивный макет](index.html): A/B/C, одинаковая синтетическая лиса, демо состояний и отмены/подтверждения. Реальной печати и загрузки пользовательских файлов нет.
- Chromium/Playwright: 6 комбинаций A/B/C × 1024×768/768×1024, проверки отсутствия overflow, Enter/Escape, empty/error/link → recovery, отмены и подтверждения прошли. Скриншоты шести комбинаций визуально просмотрены; C переработан после первого просмотра (группа команд приблизилась к листу). B в узком окне совпадает по композиции с A; C сохраняет компактную группу. Доступность реального планшета, dark theme, нативные токены, actual print dialog, UI-13 и production fidelity NOT_VERIFIED. Рекомендация B для альбомной ориентации, A при узком окне; выбор владельца открыт.
- Стили макета условные, не канонические Vanya UI компоненты. Native mapping и реализация после выбора. Не заявляем полный design pipeline PASS.
