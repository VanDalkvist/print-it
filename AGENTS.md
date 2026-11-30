# Print It
- Рабочая ветка main. Публичный исходный код; приватные изображения, идентификаторы пользователей и устройств, адреса сети, ключи и локальные конфигурации исключены.
- Минимальный локальный Android-клиент. Без аккаунтов, телеметрии, облачного хранения, сетевых разрешений и собственного драйвера без отдельного решения.
- Проверки Android на синтетических изображениях. Физическая печать только по явному действию пользователя.
- GitHub Actions, если используются, только ручной workflow_dispatch. Сборка и проверка устройства фиксируются отдельно от коммита.

## Active engineering workflow
- Архитектура: [Capacitor composition](docs/architecture/capacitor-composition.md); единственный активный план: [Capacitor composition plan](docs/superpowers/plans/2026-11-30-capacitor-composition.md). Старый native-план исторический.
- Перед изменениями: context-recovery, arch-improvement-loop, arch-rules-context, experiment-driven-development, fowler-architecture-review; для реализации arch-rules-slice-planning + Superpowers TDD. Ревизии workflow фиксируются для цикла. Каждый эксперимент имеет независимый наблюдаемый результат и receipt; соединение через явную композицию, после CAP-000/AP-075.
- Для любого UI: canonical vanya-ui skill, reference-research при новой композиции, VUI consumer adoption/check/verify/review; UI-PROMOTION-001, Vitest и Playwright по соответствующим Vanya skills. Использовать проверенный immutable pin, реальные компоненты и токены, отдельные визуальные gates. Не копировать HTML-стили макета. Дизайн-системные gaps фиксировать; отдельное согласование изменений общей библиотеки.
