# Подача в Obsidian Community Plugins

## Что уже готово

- Публичный репозиторий: `raznznzosoded/Obsidian-cosmos-graph-style-menu`.
- В корне основной ветки: `manifest.json`, `README.md`, `LICENSE`,
  `versions.json`, `styles.css`, исходники и тесты.
- GitHub Release **1.0.0** с отдельными `main.js`, `manifest.json`,
  `styles.css`, `LICENSE`, `THIRD-PARTY-NOTICES.md`, `THREE-LICENSE.txt`,
  `folder-cosmos.zip` и двумя HTML-демо.
- `manifest.json`: ID `folder-cosmos`, версия `1.0.0`, `minAppVersion` `1.8.0`,
  `isDesktopOnly: true`, описание короче 250 символов.
- README описывает назначение, установку, управление, приватность и ограничения.
- Плагин не использует сеть, телеметрию, рекламу и самообновление.
- Проверки: 23 теста, typecheck, `eslint-plugin-obsidianmd` без ошибок,
  браузерные UI/lifecycle-тесты, проверка рендера лава-частиц.

## Проверка перед подачей

1. Откройте репозиторий и страницу релиза **в режиме инкогнито**.
   Если GitHub возвращает 404 без входа, публичная видимость аккаунта
   ограничена; сначала обратитесь в GitHub Support.
2. Убедитесь, что тег релиза — ровно `1.0.0`, без префикса `v`.
3. Проверьте, что в релизе есть отдельные `main.js`, `manifest.json`,
   `styles.css`, а не только ZIP.
4. Убедитесь, что ID `folder-cosmos` всё ещё свободен в каталоге.
5. Проверьте установку на тестовом хранилище Obsidian.

## Шаги подачи

1. Войдите на [community.obsidian.md](https://community.obsidian.md)
   с аккаунтом Obsidian.
2. Привяжите GitHub-аккаунт, чтобы подтвердить владение репозиторием.
3. Нажмите **Add plugin** и выберите репозиторий.
4. Дождитесь автоматической проверки. Она обычно занимает несколько минут.
5. Исправьте замечания, если они есть, и выпустите новую версию с новым тегом
   и обновлённым `manifest.json`.
6. После успешной проверки плагин появится в каталоге и станет доступен
   для установки внутри Obsidian.

Официальные ссылки:

- [Submit your plugin](https://docs.obsidian.md/Plugins/Releasing/Submit+your+plugin)
- [Submission requirements](https://docs.obsidian.md/Plugins/Releasing/Submission+requirements+for+plugins)
- [Developer policies](https://docs.obsidian.md/Developer+policies)

## Если GitHub-аккаунт скрыт от публики

Симптомы: профиль и публичные репозитории открываются только после входа,
а в инкогнито возвращают 404; GitHub Actions может не запускаться.
Это ограничение видимости на стороне GitHub, а не проблема плагина.

1. Проверьте почту и уведомления GitHub: там может быть письмо о проверке.
2. Откройте [appeal/reinstatement](https://support.github.com/contact/account-appeal)
   и опишите ситуацию; приложите username, дату, симптомы и ссылку на репозиторий.
3. Не создавайте много одинаковых обращений; отвечайте в существующем тикете.
4. Убедитесь, что email подтверждён и включена двухфакторная аутентификация.
5. После восстановления видимости повторите проверку в инкогнито и отправьте
   плагин в каталог.

Пока аккаунт скрыт, каталог не сможет проверить репозиторий и релиз.
