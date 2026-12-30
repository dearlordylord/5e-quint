# Runtime: окно завершилось, вызов ещё работает

Точный TS probe5e08e4092f даёт4/4 наблюдений; source=same, tests0, полный runtime types0, lint0. Это подтверждённый предел выбранного опыта, не поддержка композиции и не production изменение. Family BLOCK.

## Конкретное поведение

Readied Club с законным Slow (equipment.md:108) наносит2+3урона, B25. B принимает Hellish Rebuke (spells.md:3129,3134), A проваливает save,11Fire. В native после этого появляется обычный triggeredUseDecision «Use Slow» отA, point attackDamageDealt, приHP A19/B25, slotB1. Ответ use создаёт speedModifier отA наB; вопросов нет, EndTurnB законен. То же с восстановлением на каждом вопросе.

На selected Coref45 ровно тот же допущенный путь до последнего ответа damage Rebuke; вместо Slow получается invalid/staleSubject с единственной причиной «The native response did not complete the selected Core call's window.» Whole native weapon resolver запрещён spy. Это не ошибка admission/импорта, не притворный afterDamage frame и не новая трактовка SRD. Новый тест лишь наблюдает уже имеющееся правило/исполнение, Runtime/Quint не менялись.

## Что именно смешано

В opportunity-attacks2746–2770 native hitUsesAfterDamage сознательно остаётся ПОСЛЕ окна damage Reaction по существующему порядку A90. Этот опыт не пересматривает трактовку и не выводит новый универсальный порядок из SRD. В interrupt-execution489–556 продолжение primaryAttackFollowUp исполняет реальный resolvePrimaryAttackFollowUp, который вправе вернуть обычный вопрос. interrupt-lifecycle1073–1081 правильно исполняет native continuation;1084–1093 ошибочно требует от результата сразу resolved и прежний top owner. Срок окна ошибочно принят за срок вызванной процедуры.

Core должен получить законченный игровой результат именно вызова. Runtime должен до него владеть текущим дочерним запросом, допуском его ответа, ошибкой/retry, checkpoint, расходами, возвратом, restore и очередностью предков. Вопрос Slow принадлежит native hit work, не новому запуску родительского Core. Нельзя возобновить Core при needsHoles, снова вызвать весь weapon resolver или держать закрытое Reaction окно открытым ради ownership: последнее повторно делает доступной уже обработанную реакцию.

## Две общие формы, до новой реализации

### A. Перепривязка ожидания к следующему frontier

Сохранить CoreActivation/CoreWaitBinding, но закрытие окна выдаёт не отказ, а новый шаг того же вызова:

```ts
// Эскиз, не существующий API.
type NativeProgress =
  | { tag: "returned"; result: NativeCoreReturn }
  | { tag: "pending"; result: NeedsInput; resume: NativeRequestResolver };
function advanceWait(activation: CoreActivation, progress: NativeProgress): Settlement;
```

Runtime обязан построить resume из native continuation, а не из Core route. Номинальная привязка следующего окна/обычного вопроса переносится с тем же call owner/одноразовым token. Это требует поправить close, binding lifetime/coreWaitRemainsOpen, publishCoreWait, question evaluation и restore, не просто убрать outcome.tag guard. Текущий captured weapon question callback roll.finish не годится для Slow после Reaction: он принадлежит ранней стадии; возвращать по нему значит снова исполнять не ту работу.

Плюс: можно удержать существующий generator/control metadata, малый первый срез. Минус: владельцу вызова всё ещё приходится менять идентификацию при каждой смене формы pending frontier. Есть риск получить ещё один mode/перенос для следующего случая. Optional attackDefense всё ещё зависит от ручного cast у автора. Стоимость ниже лишь предположение, опыт её не измерял.

### B. Граница дочернего вызова до его terminal result

Один Runtime owner живёт через ноль, одно или много окон/обычных вопросов, а текущий native request сменяется внутри него:

```ts
// Эскиз, не готовый общий исполнитель в репозитории.
type CallStep<R> =
  | { tag: "input"; request: NativeRequest; resume: NativeRequestResolver<R> }
  | { tag: "return"; state: BattleState; value: R };
type CallOwner<R> = { id: CallId; parent: ParentCall; currentToken: Token; child: CallStep<R> };
function stepCall<R>(owner: CallOwner<R>, admitted: Answer): CallStep<R>;
```

Для defense R=принятые roll/reductions, для hit work R=завершённый результат. Тип результата задаёт capability вызываемой стадии, а не optional строка и cast в генераторе. Окна лишь долговечные checkpoint для реакций, а не единственный признак незавершённого вызова. Core читает игровой порядок call(defend)/call(hit work), не синхронизирует окна.

Единственного владельца нужно выделить вместо наращивания третьего параллельного owner поверх CoreWait и InvocationData. Идентичность и историю остаётся доказывать Runtime; native work/endpoint получают ответы по исходному запросу. Восстановление выводит этот owner из существующего корня и принятой истории; не сериализует генератор и не дублирует durable cursor. Проверить это ещё нужно.

Существующий BattleRuntimeInvocation даёт полезный пример линейного владельца currentSession/currentTransaction и explicit returnToInvocation, но НЕ готовую замену. open допускает только transaction=null+ordinarySubject; settleOperationEvaluation3400–3406 возвращает ему только при пустом всём interruptStack; settleInvocationReturn3682–3707 требует внешнюю subjectContinuation. Вложенный readied attack живёт под родительским окном, поэтому механическое переиспользование этого API не проходит.

ADR0010 требует канонический execution request как источник pending metadata, не вывод из Hole. BattlePendingProcedure сейчас различает subjectResolution/turnBoundary/turnStart, а не отдельный native hit work. Это не готовый NativeRequest из эскиза; такой контракт придётся выразить у исполнителя работы, а не выдумать по label Slow или rolledDice.

Плюс B: один срок вызова, один owner, типизированный result; выбранный контрпример перестаёт быть специальным. Минус: больший первоначальный переход в contracts/dispatcher/owner/restore, существующие native capabilities ещё не все имеют явный terminal endpoint. Дешёвый перенос следующей семьи, стоимость history/replay/depth и чтение следующего автора этим эскизом не доказаны.

## Рекомендация и критерий остановки

Для следующего ограниченного опыта предпочесть B как целевую семантику. A допустим только как частная реализация этой семантики, если переносится тот же owner и канонический native request без классификатора правил, нового ответа в Core и второго durable cursor. Само «разрешить needsHoles в close» отвергнуть: оно теряет и место возврата, и исполняемую работу. Не добавлять исключение Slow.

До кода отдельно назвать заменяемые владельцы/запросы и полную цену native adapter ремонта. Успех следующего опыта: тот же Shield + этот Slow/Rebuke в обоих режимах, незаконный ответ/retry, stale token/foreign owner, однократный урон/slot/Reaction/Slow, restore и сохранённый независимый Quint->TS. Контроль удаления общего возврата должен ломать поведение, а не init. Если ради этого надо снова вызвать whole native weapon или распознавать имя/тип правила у Core, остановить вариант. Новое семейство, Neon/MCP/production не требуются для этого решения и не запускаются.

Полное независимое ревью Movee122 получено отдельно, ALLOW всего diff против48b8. Это не основание снимать family BLOCK и не команда merge.
