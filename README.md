# Print It

Минимальное Android-приложение: выбрать изображение, посмотреть и распечатать.

## Как пользоваться
1. Настроить штатную службу печати Android (например, Mopria или Epson Print Enabler) и подключить принтер.
2. В приложении с картинкой нажать «Поделиться» → Print It. Если сервис передаёт ссылку, скачать изображение и выбрать файл кнопкой «Выбрать картинку».
3. Нажать «Распечатать», выбрать принтер и подтвердить параметры в системном диалоге.

Ориентация определяется по картинке; изображение вписывается целиком, параметры бумаги и число копий выбираются в Android. Скачивание ссылок и многокартинные листы пока отсутствуют.

## Установочный файл (первый запуск)

Открыть [Build APK](https://github.com/VanDalkvist/print-it/actions/workflows/build-apk.yml) → Run workflow → main → Run workflow. После успешного запуска скачать артефакт `print-it-debug`, распаковать ZIP и установить APK на планшет. Workflow запускается вручную. Артефакт хранится 7 дней. Для следующих версий локальная стабильная подпись необходима: временная debug-подпись runner может отличаться, и Android может потребовать переустановку.

## Сборка
Android 9+ (API 28); JDK 17; Android SDK Platform 35; Build Tools 34.0.0; Gradle 8.9. Открыть в Android Studio или использовать установленный Gradle:

```sh
sh checks/test.sh
gradle :app:assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

APK пока не проверен. Для обновлений сохраняйте один ключ подписи; debug APK предназначен для локальной проверки.

## Приватность
Нет сетевого разрешения, серверов, аккаунтов, аналитики, сохранения изображений приложением. Файл читается по выданному Android content URI; изображение в памяти передаётся штатной службе печати, у которой собственная политика. Используются синтетические тестовые данные.

[План и проверки](docs/verification.md).

Источники: [Android sharing](https://developer.android.com/develop/ui/compose/sharing/receive), [Android photo printing](https://developer.android.com/training/printing/photos), [AndroidX Print 1.1.0](https://developer.android.com/jetpack/androidx/releases/print), [AGP 8.7](https://developer.android.com/build/releases/agp-8-7-0-release-notes).
