# BEDR: сохранённый чекпоинт B

Статус: BLOCK интеграции и переноса семейства; ALLOW сохранить ограниченный опыт. Это ветка свидетельств, не переключение production и не статья.

## Ключевой фрагмент и контрпример

[Граница допуска возврата на 8ae8f37e45](https://github.com/dearlordylord/5e-quint/blob/8ae8f37e45d4b033c7349b92307c831c8468f1d5/packages/battle-runtime/src/battle-core-wait.ts#L138-L154) принимает native-продолжения только известных ей форм. [Исполняемый контрпример](https://github.com/dearlordylord/5e-quint/blob/8ae8f37e45d4b033c7349b92307c831c8468f1d5/packages/battle-runtime/src/lab1349-paid-owner/readied-weapon-limit.test.ts#L48-L70): один допущенный readied Longsword, реально запрошенные видимость и дистанция, урон5+3. Native открывает Hellish Rebuke при HP22 и после отказа завершает ход; выбранный Core отвергает тот же ответ урона, public HP30. Архив requested-after-damage-limit содержит source=same, tests0 (два теста наблюдаемой разницы), full runtime types0, lint0. Зелёный тест предела не означает поддержку этой композиции.

## Что доказано

- Move ff4915f0d6: независимый Sol ALLOW реальный возвращённый HP вместо частной копии очереди. Проверено изменение возвращённого урона; это не доказательство числа частных вызовов. Метаданные регистрации e1225f2bc9.
- Readied weapon 8ae8f37e45: общий resolveOrderedHit читает защиту после Shield; неверный ответ допускает повтор; failed restore не крадёт живого владельца. Quint29918:48 выполнений двух фиксированных путей в live/restore, не48 разных правил. Удаление второй проверки попадания ломает фактический Shield исход, а damage-пути проходят.
- Холодный weapon-потребитель стартовал после выхода производителя; оба исхода Shield/decline завершились.
- MCP280c: обе поверхности завершили Shield/decline через reopen до End Battle; общий job красный из-за ошибочного Dodge ожидания. Не называть весь job зелёным. MCP здесь проверка доступности, не архитектурный аргумент.
- Независимый Sol: ограниченный K9 ALLOW, интеграция/семья BLOCK. Полный вывод и границы в sol-review-8ae.md.

## Что не доказано

Меньшая цена следующего автора/миграции, произвольная композиция native детей, стоимость длинной истории и глубокой вложенности. Клонирование графа и replay остались в цене. Первые Dodge и Rebuke без запрошенной видимости были неверными опытами; они сохранены как затраты, а не доказательства дефекта.

## Разделение ответственности для следующей проверки

Конкретное правило задаёт игровое последствие и его вопросы. Core задаёт порядок и ожидаемый результат вызова. Runtime сохраняет допуск ответов, владение вызовом, исполнение native-продолжения, стек окон и восстановление. Вывод права возврата из формы native continuation смешивает эти обязанности. Минимальная следующая гипотеза проверяется отдельно, не задним числом изменяет этот чекпоинт.

Исходные ветки сохранены в origin/codex/1349-move-visible и origin/codex/1349-readied-weapon без force/master. manifest.json содержит SHA256 всех скопированных файлов. Архивы содержат фактические source/before/after, раздельные exit codes и журналы собственных запусков; не полный transcript. Исторические ошибки и частичные результаты подписаны в state.md и обзоре.

## Минимальная проверка границы возврата

На [f45c449604](https://github.com/dearlordylord/5e-quint/blob/f45c4496040b2c92a999b4560b09087ad969c610/packages/battle-runtime/src/battle-core-wait.ts#L127-L156) вызов явно запрашивает результат защиты. Обычный завершённый native результат допускается по принадлежности экземпляру вызова: nominal outer/native checkpoint, route/subject внешнего владельца, одноразовый token и предки остаются проверяемыми. Форма native continuation больше не является списком разрешённых правил. Runtime по-прежнему исполняет продолжение и возвращает Core только resolved при том же внешнем владельце. [Тот же контрпример, теперь принимаемый](https://github.com/dearlordylord/5e-quint/blob/f45c4496040b2c92a999b4560b09087ad969c610/packages/battle-runtime/src/lab1349-paid-owner/readied-weapon-limit.test.ts#L65): Rebuke после8урона, decline либо accepted cast с save failure и11Fire; HP атакующего19, цели22, слот1, Reaction потрачена, EndTurn. Live и restore на каждом вопросе. Native обработчики/законы и исполнитель продолжений не менялись, production не переключён.

Точный receipt source=same, tree488903b059897394d143ede3f1c253d14f38f59a: tests20/20, полный runtime typecheck0, lint0, Quint typecheck0. Восемь MBT случаев выполняют четыре фиксированных пути в двух режимах:6 повторов каждого,48 выполнений. Из них24 — прежние Shield/declineDamage,24 — тот же Rebuke decline/accepted. Это не новые48композиций и не доказательство произвольной вложенности.

Причинные контроли на том же SHA:
- Вернуть whitelist resolved continuation:4 Rebuke MBT падают на реальном ответе урона с отказом native response window;4 прежних Shield/damage проходят. Не ошибка импорта или старта.
- Удалить вторую wouldHit:2 Shield MBT требуют done, получают rolledDice с незавершённым Ready;2 declineDamage проходят.
- Удалить реальную оплату слота:2 accepted Rebuke MBT доходят до done/HP19/22, но получают slotsSpent0 вместо1;2 decline проходят.
Все исходные bytes восстановлены, source=same. Архивы call-return-final и call-return-controls содержат раздельные коды и JSON утверждений.

Первый probe69e имел пропущенный внутренний потребитель нового returns и ошибку TS: не у каждого native continuation есть subject. Оба ремонта входят в цену. e761 имел неверный новый прогноз раннего slot payment на pending save,18/20tests и types2; это не green и его control не используется как причинное доказательство. SRD spells.md:87 требует расход при cast, но не определяет сбор ответов API; ADR0009:7–10 оставляет обычный pending на preceding durable checkpoint, тогда как принятие Reaction уже расходует её. Исправлена эта проекция oracle:0slots на pending save/damage,1 на завершении, все поля сравниваются точно. Контроль без реальной оплаты доказывает, что финальный расход не исчез из требований. Старый Quint не изменён.

Тот же независимый Sol без авторства поддержал ограниченную гипотезу; полный ответ sol-review-f45.md. Его вывод не заменяет готовность или второго автора следующей процедуры. Остались два конкретных предела: закрытие native окна в ещё один вопрос/окно по-прежнему даёт staleSubject в interrupt-lifecycle:1084–1093; ожидаемый defense payload задаётся optional returns и cast генератора, поэтому его пропуск не запрещён типами. MBT различает роли двух rolledDice по истории драйвера; это bounded evidence, не универсальная идентификация вопросов.

Итог: на исходном контрпримере неправильная зависимость допуска от native representation устранена без исключения Rebuke. Экономия следующей миграции и общая композиция не доказаны, family/integration BLOCK сохраняется. Стоимость full experiment:7 файлов, включая новый независимый oracle и мост;256 добавлений и20удалений — исторический сигнал, не критерий. Цена двух исправлений постановки и статической ошибки включена. Новых MCP прогонов нет: прежний конечный receipt280c сохранён, новая capability ready не объявляется и матрица не расширяется. Неизмеренные история/глубина и ручной контракт результата остаются в оценке.

## Закрытие окна не завершает native вызов

[Точный real-TS контрпример5e08e4092f](https://github.com/dearlordylord/5e-quint/blob/5e08e4092f/packages/battle-runtime/src/lab1349-paid-owner/readied-weapon-next-question.test.ts#L66): readied Club с законным Slow → damage2+3, B25 → принятая Hellish Rebuke → A failed save/11Fire → native спрашивает «Use Slow», принимает use и завершает ход, HP19/25, slotB1. Выбранный Core на том же последнем ответе урона Rebuke вместо вопроса возвращает invalid/staleSubject из interrupt-lifecycle1084–1093. Whole native weapon resolver на selected пути запрещён. Live и restore на каждом вопросе. Четыре зелёных теста доказывают два успешных native исполнения и два наблюдения отказа Core, а не поддержку этой композиции. Новый тест не меняет Runtime/Quint, порядок A90 не пересматривается. Exact source=same, tests0, полный runtime types0, lint0.

[Сравнение двух общих границ Runtime](readied-weapon/runtime-boundary-comparison.md) разбирает перенос ожидания между frontier и единый owner дочернего вызова до terminal result. Второй рекомендован для следующего ограниченного опыта, не реализован и не одобрен к интеграции. Existing BattleRuntimeInvocation не готовая замена: возвращает только при пустом всём interruptStack, тогда как наш дочерний вызов вложенный. Убрать guard needsHoles или переоткрыть закрытое Reaction окно недостаточно. Цена native request/endpoint, single owner и restore остаётся открытой; нового cursor и исключения Slow не добавлено. Диагностический артефакт служит исследованию, не production. Family BLOCK сохраняется.

[Полный независимый ALLOW Movee1225f2bc9](move-visible/sol-review-e122.md) теперь включает весь diff против48b8a30be9, в том числе package command и регистрацию. Это supersedes driver-only ff491 review. Required PR glob уже находил этот MBT; новый command даёт фокусный запуск под прежним lock. Семь остальных missing inventory entries не исчезли, общий inventory всё ещё1. Merge не выполнен. Neon/MCP не запускались.

## Владелец вызова до окончательного результата

[Итог и ограничения](readied-weapon/call-scope-outcome.md), [независимый Sol](readied-weapon/sol-review-call-scope.md), [коды завершения](readied-weapon/call-scope-result.json).

Минимальный Rebuke → Slow теперь завершается, включая восстановление в новом процессе, неверный ответ и отказ повторному завершённому токену. Runtime использует уже существующее удержанное native-продолжение. Возврат caller запрещён до результата; отдельного исключения для Slow нет.

[Ключевой код Runtime](https://github.com/dearlordylord/5e-quint/blob/73a6445b7eb1c8e7c52a0ee21b5c1dff259044a8/packages/battle-runtime/src/battle-reducer/interrupt-lifecycle.ts#L1051), [контрпример и проверка однократности](https://github.com/dearlordylord/5e-quint/blob/73a6445b7eb1c8e7c52a0ee21b5c1dff259044a8/packages/battle-runtime/src/lab1349-paid-owner/readied-weapon-next-question.test.ts).

81 проверка на 315ee и 8 фокусных на финальной тестовой правке 73a6445 пересекаются. Контроли ломают соответственно новое продолжение и однократность. Семейный BLOCK сохраняется: допуск следующего выбранного Core-ребёнка привязан к исходному native checkpoint. Произвольная композиция и экономия следующей миграции не доказаны.

## Волна B: следующий выбранный вызов

[Чекпоинт для обсуждения](readied-weapon/wave-b-checkpoint.md) содержит код, контрпример, прогноз и ссылки BEDR/ADR. [Результаты и границы](readied-weapon/later-child-result.json), [исходные ожидания](readied-weapon/later-child-plan.md).

В окне после урона B Runtime допускает сообщение объявленного триггера C и предлагает его подготовленную атаку. Native исполняет её и возвращает прежний ответ B, затем Rebuke и Slow. Выбранное исполнение той же процедуры отклоняет C, потому что новый checkpoint отличается от исходного. Удаления одного сравнения недостаточно. Обход всей проверки допуска меняет исход первого шага C; полного завершения этот контроль не доказывает. Семейный BLOCK сохраняется.

Шесть проверок описывают два native-сценария, два отказа выбранного пути и два native-контроля без C, в живом и восстановленном сеансе. Это не шесть поддержанных Core-композиций. Запись Ready A остаётся и без C; исходное требование её убрать не выполнено native-путём. Продуктовый код и Quint не изменены.
