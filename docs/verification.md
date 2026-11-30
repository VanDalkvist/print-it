# v0.1.0 — первый вертикальный срез
## План
- [x] Android ACTION_SEND image/* и штатный выбор файла, текстовая ссылка → подсказка.
- [x] Ограниченный декодированный bitmap, предпросмотр, явный запуск Android PrintHelper.
- [x] Проверка математического ограничения размеров на JVM.
- [ ] Сборка APK и Android lint.
- [ ] Реальный проход на планшете, включая Pinterest и принтер.

## Архитектура
MainActivity владеет состоянием текущего изображения и UI; ImageBounds — чистая функция ограничения размера. AndroidX PrintHelper и системный picker — внешние границы. Без сервисов, БД, драйверов и сетевых разрешений. Никаких повторных заданий по таймеру. Только content URI. Имя print job фиксированное, исходные имена и ссылки не логируются. Декодирование на отдельном потоке; устаревший результат игнорируется. Ограничение 3500px по большей стороне — компромисс размера и памяти. После уничтожения процесса изображение может потребоваться выбрать снова.

## Evidence
- JVM: исходный fit без ограничения дал AssertionError [6000, 4000]; исправление прошло 5 checks.
- APK/lint: BLOCKED. SDK и Gradle отсутствуют; DNS к dl.google.com и services.gradle.org недоступен.
- Android URI permissions, decode, print dialog, PDF, физическая печать, скриншоты: NOT_RUN.
- Pinterest: фактический MIME NOT_VERIFIED. Ссылка обрабатывается подсказкой, без сетевого доступа.
- Архитектурный review: статический; black-box gate BLOCKED до Android runtime. Полный Arch Loop не закрыт.
- Сетевой и web-профиль неприменимы; файловый ввод локальный. Внешняя системная служба печати имеет собственные правила обработки. Фактическое поведение устройства UNKNOWN.

## Проверка на устройстве
1. Синтетическая портретная и горизонтальная картинки → выбор, preview, печать в PDF: содержимое целиком, ориентация, один лист при одной копии.
2. Share image/* → preview; отменить печать, вернуться и снова открыть диалог.
3. Share text/plain → инструкция; печать отключена.
4. Повреждённый файл, отозванный URI grant → сообщение, без задания.
5. Реальный Pinterest: записать только тип payload и число действий, без изображений или URL.
6. Принтер недоступен → системный статус; без автоматического повтора. Затем один лист на реальном принтере по подтверждению пользователя.

Приватные материалы не публикуются.

## Build recovery — 2026-11-30

[Run #1](https://github.com/VanDalkvist/print-it/actions/runs/46398387647), job Android SDK: `sdkmanager: command not found`, exit 127; compile and APK skipped. Upstream [runner issue](https://github.com/actions/runner-images/issues/13674), [setup-android v4.0.3](https://github.com/android-actions/setup-android/blob/v4.0.3/action.yml). Main `7e1d3704c3c26c6ca3e1bb9cbc38c8158d6bc621`: explicit SDK setup and toolchain preflight. Manual-only policy remains. Fresh dispatch on main required; rerun old SHA would retain old workflow. Build and native runtime NOT_VERIFIED; no APK claim. [Design experiment](../experiments/design-001/README.md) separate from native implementation.
