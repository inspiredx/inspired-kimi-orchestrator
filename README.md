# Inspired Kimi Orchestrator

Локальный центр управления командой из шести Kimi Code-агентов с защищённым веб-интерфейсом, живой схемой взаимодействий и итоговым синтезом решений.

![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-2854c5)
![Kimi Code CLI](https://img.shields.io/badge/Kimi_Code_CLI-2.1-ed5a35)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-181915)
![License: MIT](https://img.shields.io/badge/license-MIT-6f7f21)

![Inspired Kimi Orchestrator](docs/dashboard.png)

## Возможности

- **Шесть изолированных агентов:** координатор, практик, исследователь, скептик, рецензент и интегратор.
- **Параллельное исследование:** три специалиста независимо работают над задачей, затем передают результаты рецензенту.
- **Текущая модель Kimi Code:** используется модель и авторизация установленного CLI. Отдельный API-ключ, Ollama или другой model provider не нужны.
- **Живая схема:** направленные связи, анимированные передачи, состояния и ответы участников в реальном времени.
- **Мониторинг:** этапы, хронометраж, число передач, события, `session_id`, ошибки и полные ответы агентов.
- **Управление запуском:** создание задачи и остановка всего дерева дочерних Kimi-процессов.
- **HTTPS и WSS:** локальный самоподписанный сертификат с SAN для `localhost` и `127.0.0.1`.
- **Восстановление соединения:** WebSocket автоматически переподключается и получает актуальный снимок состояния.
- **Адаптивный интерфейс:** desktop/mobile-раскладки, локальные шрифты и поддержка `prefers-reduced-motion`.

## Как работает команда

```mermaid
flowchart LR
    U[Оператор] --> C[Координатор]
    C --> P[Практик]
    C --> R[Исследователь]
    C --> S[Скептик]
    P --> V[Рецензент]
    R --> V
    S --> V
    V --> I[Интегратор]
    I --> O[Согласованный результат]

    W[React dashboard] <--> API[HTTPS API + WSS]
    API <--> ORC[Node.js orchestrator]
    ORC <--> C
```

Каждый участник запускается как отдельный неинтерактивный процесс:

```bash
kimi -p --agent-file agents/<role>.md --output-format stream-json
```

Node.js-оркестратор последовательно выполняет этапы `planning → solutions → review → synthesis`, запускает трёх специалистов параллельно, разбирает JSON-события CLI и транслирует их в браузер через WebSocket.

Последующие запуски продолжают предыдущие сессии агентов через `kimi --session`: прежние сообщения остаются неизменным префиксом контекста, что позволяет DeepSeek и другим провайдерам с автоматическим prefix caching использовать cache hit. Кнопка «Новый контекст» разрывает эту связь и предотвращает бесконечный рост контекста. Точные счётчики `prompt_cache_hit_tokens` через `stream-json` Kimi CLI сейчас недоступны.

Запросы, ответы агентов, события и идентификаторы сессий сохраняются в `data/history.json`. Панель «История запросов» загружает их отдельно от live-состояния, а после перезапуска сервера сессии восстанавливаются из последних записей.

## Быстрый старт

### Требования

- Node.js **22 или новее** и npm.
- [Kimi Code CLI](https://www.kimi.com/code/docs/en/) **2.1+**.
- Действующая авторизация Kimi Code: `kimi login`.
- OpenSSL. На Windows он обычно входит в Git for Windows; генератор также попытается найти его относительно установленного Git.

### Установка

```bash
git clone https://github.com/inspiredx/inspired-kimi-orchestrator.git
cd inspired-kimi-orchestrator
npm install
npm run cert
npm run build
npm start
```

Откройте **https://localhost:4173**.

Поскольку сертификат самоподписанный, браузер при первом открытии покажет предупреждение. Для локального использования выберите «Дополнительно» → «Перейти на localhost». Не отключайте проверку сертификатов глобально и не публикуйте закрытый ключ.

`npm run cert` не перезаписывает существующую пару файлов. Чтобы создать сертификат заново:

```bash
npm run cert -- --force
```

### Запуск с DeepSeek Flash

Скопируйте пример локальной конфигурации и вставьте свой ключ в `deepseek.local`:

```bash
cp deepseek.local.example deepseek.local
npm run start:deepseek
```

Файл содержит одну переменную `DEEPSEEK_API_KEY` и исключён из Git шаблоном `*.local`. Секрет в `config.toml`, аргументах процесса и репозитории не сохраняется. Изолированная конфигурация Kimi Code создаётся в `.tools/kimi-deepseek`, поэтому основной аккаунт Kimi не используется. Перед первым запуском выполните `npm run build`.

### Доверенный HTTPS через Tailscale Serve

[Tailscale Serve](https://tailscale.com/kb/1242/tailscale-serve) даёт постоянный адрес `https://<устройство>.<tailnet>.ts.net` с автоматически выпущенным сертификатом. Динамический IP, NAT и отсутствие проброса портов не мешают подключению. Адрес доступен только устройствам вашего tailnet и не публикуется в открытом интернете.

1. Установите [Tailscale](https://tailscale.com/download) на компьютер с приложением и на устройство, с которого откроете панель.
2. Оставьте приложение запущенным через `npm start`.
3. В другом терминале выполните:

```bash
npm run tailscale
```

При первом подключении Tailscale откроет страницу входа. Скрипт сам подключит аккаунт, настроит постоянный reverse proxy и выведет HTTPS-адрес. Включите MagicDNS и HTTPS Certificates в [настройках DNS tailnet](https://login.tailscale.com/admin/dns), если Tailscale попросит это сделать.

Serve работает в фоне и восстанавливается после перезагрузки. Локальный `npm start` при этом должен быть запущен. Самоподписанный сертификат остаётся только на loopback-соединении между Tailscale и приложением; браузер получает доверенный сертификат Tailscale.

```bash
npm run tailscale -- status  # Проверить конфигурацию и показать адрес
npm run tailscale:stop      # Отключить Serve на настроенном HTTPS-порту
```

Не используйте `tailscale serve reset`, если на устройстве настроены другие сервисы: он удалит всю конфигурацию Serve.

### Режим разработки

```bash
npm run dev
```

- Клиент Vite: **https://localhost:5173**.
- Production/API-сервер: **https://localhost:4173**.

Vite использует тот же сертификат и проксирует API и WebSocket на локальный backend.

## Команды

| Команда | Назначение |
| --- | --- |
| `npm run cert` | Создать самоподписанный сертификат, если его ещё нет |
| `npm run cert -- --force` | Пересоздать сертификат и закрытый ключ |
| `npm run dev` | Запустить клиент и сервер с перезагрузкой |
| `npm run typecheck` | Проверить TypeScript во всех workspace |
| `npm run build` | Собрать shared, server и client |
| `npm start` | Запустить production-сервер на порту 4173 |
| `npm run start:deepseek` | Запустить с DeepSeek Flash и `deepseek.local` |
| `npm run tailscale` | Подключить Tailscale и настроить доверенный HTTPS |
| `npm run tailscale -- status` | Показать состояние Serve и адрес панели |
| `npm run tailscale:stop` | Отключить Serve |

## Настройка через окружение

Файл `.env` автоматически не загружается. Задайте переменные в shell перед запуском. Исключение — `deepseek.local`, который специально загружает команда `npm run start:deepseek`.

| Переменная | По умолчанию | Описание |
| --- | --- | --- |
| `PORT` | `4173` | Порт HTTPS/WSS-сервера |
| `KIMI_CLI_PATH` | `kimi` | Путь к исполняемому файлу Kimi Code |
| `KIMI_AGENT_TIMEOUT_MS` | `300000` | Тайм-аут одного участника в миллисекундах |
| `OPENSSL_PATH` | автоматический поиск | Путь к OpenSSL для `npm run cert` |
| `DEEPSEEK_API_KEY` | нет | Ключ DeepSeek; только локально через `deepseek.local` или shell |
| `TAILSCALE_CLI_PATH` | автоматический поиск | Путь к исполняемому файлу Tailscale |
| `TAILSCALE_HTTPS_PORT` | `443` | Внешний HTTPS-порт Tailscale Serve |

Пример для PowerShell:

```powershell
$env:KIMI_CLI_PATH = "C:\Users\me\.kimi-code\bin\kimi.exe"
$env:PORT = "4173"
npm start
```

Пример для Bash:

```bash
export KIMI_CLI_PATH="$HOME/.kimi-code/bin/kimi"
export PORT=4173
npm start
```

## HTTP и WebSocket API

| Метод | Путь | Описание |
| --- | --- | --- |
| `GET` | `/api/health` | Доступность CLI, версия и активный запуск |
| `GET` | `/api/state` | Полный снимок команды, событий и метрик |
| `POST` | `/api/runs` | Запуск задачи с JSON `{"goal":"..."}` |
| `POST` | `/api/runs/:id/stop` | Остановка активного запуска |
| `GET` | `/ws` | WSS: snapshot и последующие live-события |

Пример проверки локального HTTPS без отключения проверки в самом приложении:

```bash
curl -k https://localhost:4173/api/health
```

## Структура проекта

```text
agents/                    Системные профили шести участников
certs/openssl.cnf          Конфигурация SAN локального сертификата
client/                    React, Vite, React Flow и Motion
server/                    Express, HTTPS, WebSocket и orchestrator
shared/                    Общие TypeScript-контракты
scripts/generate-cert.mjs  Кроссплатформенная генерация сертификата
scripts/tailscale-serve.mjs Настройка Tailscale Serve
.github/workflows/ci.yml   Проверка типов и production-сборка
```

## Безопасность и ограничения

- Сервер привязан к `127.0.0.1`: прямые подключения из локальной сети и интернета невозможны. Tailscale Serve предоставляет доступ только авторизованным устройствам tailnet.
- Tailscale Serve не включает Funnel: панель не становится общедоступной в интернете.
- PEM-файлы и закрытый ключ исключены через `.gitignore`.
- Самоподписанный сертификат используется только для прямого локального доступа и loopback-proxy. Через `*.ts.net` браузер получает доверенный сертификат.
- Профили участников содержат `tools: []`: агенты не получают shell и инструменты записи файлов.
- Каждый участник — отдельная сессия Kimi Code и отдельный расход модельной квоты.
- Текущее live-состояние хранится в памяти сервера. Архив запусков сохраняется в `data/history.json`, исключённом из Git; в нём могут находиться чувствительные запросы и ответы.
- Продолжение сессий сохраняет префикс для кеширования, но увеличивает контекст со временем. Используйте «Новый контекст» для смены темы или сброса накопленной истории.
- В текущей версии одновременно выполняется один командный запуск.

## Устранение неполадок

**Kimi Code CLI не найден.** Проверьте `kimi --version` и `kimi doctor`. При нестандартной установке задайте `KIMI_CLI_PATH`.

**Ошибка авторизации агента.** Выполните `kimi login`, затем проверьте простой вызов `kimi -p "Ответь коротко: связь работает"`.

**Сертификат отсутствует.** Выполните `npm run cert` до `npm run build` или `npm start`.

**OpenSSL не найден.** Установите OpenSSL либо укажите полный путь в `OPENSSL_PATH`. В Git for Windows он обычно находится в `usr/bin/openssl.exe`.

**Tailscale не найден.** Установите официальный клиент либо задайте `TAILSCALE_CLI_PATH`. Для выпуска сертификата включите MagicDNS и HTTPS Certificates в настройках tailnet.

**Порт 4173 занят.** Остановите прежний локальный сервер или задайте другой `PORT`. В dev-режиме также потребуется изменить proxy в `client/vite.config.ts`.

**Браузер не доверяет сертификату.** Для локального self-signed адреса это ожидаемо. Через Tailscale Serve предупреждения быть не должно: проверьте, что открыт именно `https://<устройство>.<tailnet>.ts.net` и оба устройства подключены к одному tailnet.

## CI

GitHub Actions запускается для `main` и pull request: устанавливает Node.js 22, создаёт временный сертификат, выполняет TypeScript-проверку и production build. Модельные запуски в CI не выполняются и квота не расходуется.

## Лицензия

[MIT](LICENSE) © 2026 Georgiy Kapustin.
