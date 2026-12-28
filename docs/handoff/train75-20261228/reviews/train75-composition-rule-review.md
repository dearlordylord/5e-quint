# Train75 — RULE composition carry

**ACCEPT, только исходная композиция.** В 14 смешанных путях не найдено нового правила, потери текущей механики или неверного разрешения трёх ручных конфликтов. Исполнение, готовность способности и производные артефакты этим review не подтверждены. Я не автор продукта или этих разрешений. CONTRIBUTING прочитан; heavy/SDK/remote запусков, продуктовых правок не было. Normal hooks0 — входящий результат оператора, не мой test/typecheck PASS.

Точный HEAD `e9b88a630bbcb6713a81abe95369b131d82be0d4`, tree `a2b715d25c5ddf5c50e296b540c132bdcdbbd0eb`, родители current74 `5b061f31d84eff06a496756ebf694807f7353eab` и fall source `346655b2389be8a796f70709ddb3f2904e1cf9d7`. Все 54 пути независимо перехешированы: 32 byte-exact incoming, 8 byte-exact current provisional, 14 смешанных. Все physical==Git HEAD; worktree clean. Вне этих 54 путей нет отличий от current74.

Для неизменённого falling source используется мой `source1720-rule-review.md` (SHA666fc644f982a861430b74b43b132576057cb7a96739130f27cae09142e29ac0); повторного полного source campaign или заимствования чужого execution не было. Оба полных diff 14 путей сохранены как `train75-mixed-vs-current.patch` и `train75-mixed-vs-incoming.patch`. Это позволяет отличить новые fall hunks от сохранённых текущих правил.

## 14 смешанных путей

| Путь                                                   | RULE carry                                                                                                                                                                                                    |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| cyclomatic-complexity-baseline.json                    | Удалён только waiver старого direct fall resolver; текущие baseline entries сохранены, новый порог не повышен.                                                                                                |
| distribution/CHANGELOG.md                              | Сохранены текущие PF/Daylight/Silence и последующие записи; добавлены fall HP/Prone и breaking removal direct resolver. Это текст, не исполнение.                                                             |
| battle-execution-composition.ts                        | Удалён только старый прямой resolver wrapper; текущие остальные процедуры остаются.                                                                                                                           |
| battle-reducer/battle-discovery.ts                     | Landing frame renamed; предлагается landing плюс существующее окончание слишком растянутого Warding Bond. Текущие другие discovery ветви не изменены.                                                         |
| battle-reducer/battle-snapshot.ts                      | Fall-frame predicate вынесен в types-only falling-creature helper; остальной snapshot/interrupt contract current сохранён.                                                                                    |
| battle-reducer/combatant-removal.ts                    | Существующее незавершённое retaliatory damage сохраняется; добавлено сохранение fall frames живых оставшихся creatures, закрытие fall Reaction с переходом к landing. Нет ghost падающего после его удаления. |
| battle-reducer/dispatcher.ts                           | Только новый fall frame name и разрешение текущей Bond separation перед HP damage; прочие current dispatch branches сохранены.                                                                                |
| battle-reducer/melee-hit-retaliatory-damage.ts         | Важное ручное решение: остаётся current `resolveLaterSpellDamageRoll`, а не incoming устаревшее дублированное приложение damage. Меняются import fall predicate и извлечение `withoutCurrentFrame`.           |
| battle-reducer/spells-active-effects.ts                | Проверка Feather Fall делегирована тому же predicate `.activeEffects.some(kind===fallingCreatureMitigationReaction)`; остальные current эффекты не меняются.                                                  |
| battle-state-execution.ts                              | Только checkpoint numeric reduction, landing frame и итог HP-damage outcome вместо прямого resolver result; текущие PF/Daylight/Silence union branches сохранены.                                             |
| mcp/src/battle-table-fact-instructions.ts              | Сохранены Sunlight/Darkness overlap и Suggestion addressee инструкции; fall raw roll instruction добавлена в WALK. Ручной конфликт комментария не удаляет current инструкции.                                 |
| mcp/src/chatgpt/battle-tool-plans.ts                   | Меняется только landing description: HP damage реально применяется. PF tools, Daylight area event и Silence aura instruction остаются current.                                                                |
| mcp/src/damage-reaction-answers.test-support.ts        | Добавлен только ответ на реально заданный fallDamageLanding; current generic Thunderwave multi-target helper сохранён.                                                                                        |
| plans/rules-kernel-coverage/battle-hole-frontier.jsonl | Только три описания fall frontier; current Phantasm rows и owners остаются. Строки не являются новым доказательством полной HP модели.                                                                        |

Пути в таблице относительно `packages/battle-runtime/src/`, если не указан иной префикс. Полные имена и SHA всех 54 находятся в JSON binding.

## Общие damage owners сохранены

Прочитан фактический current `later-spell-damage-application.ts` и вызов из melee retaliation. Roll validation, source modifiers/curse dice, Resistance, defenses, lifecycle answers, shared damage/zero HP и after-damage events остаются у текущего общего владельца. Вызов передаёт исходный `damageRoll`, удаляет ровно текущую frame через `stateToDamage`, сохраняет `distanceHoleIds`, `reactionSpellTargetFacts` и reject чужих fills. `withoutCurrentFrame` по-прежнему ровно `interruptStack.slice(0,-1)`; перенесение helper не меняет очередь. Так сохраняются нынешние attribution и возможный свободный ответ Hellish Rebuke, а не возвращается incoming старый duplicate body.

Независимо подтверждено byte-equality current→final для `later-spell-damage-application.ts`, `later-spell-damage.ts`, `damage-apply.ts`, `damage-relationship-decisions.ts`. PF/Daylight/Silence production вне 54 путей также остаётся byte-exact current; внутри смешанных путей текущие ветви сохраняются, только fall delta добавляется. Это точный source-preservation аргумент, не новый runtime regression PASS.

Incoming `applied-damage.ts` используется отдельно для fall/poison; его shared `damageLifecycleAnswers` отличается от current74 только export типа входа. Он не заменяет текущий later-spell owner. Вызов для fall не приписывает environmental damage caster/attacker и передаёт `deathFailuresAtZeroHp:1`; потому не создаёт фиктивную spell source для падения. Прежний общий pipeline сохраняет Concentration, HP/Temporary HP и Warding Bond decisions.

## Falling rules carry и пределы

`environmental-fall-procedures.ts`, new fall tests/support, Slow Fall/Feather Fall/interrupt lifecycle и оба authored play файлы byte-exact accepted source346655. Следовательно сохраняется рассмотренный исходный контракт: целый raw roll0…120 (верх20d6), снижение Slow Fall до defenses, Bludgeoning/Temporary HP/HP и общие lifecycle questions, Prone по фактически полученному damage (даже когда его поглотили Temporary HP), отсутствие Prone при0 либо immunity. Feather Fall не спрашивает damaging landing. Bond можно закончить до приземления при сообщённом расстоянии; removal других creatures не теряет оставшиеся falls.

Ограничения прежнего review действуют: manual report regular-only, water-half остаётся столу, Stone’s Endurance environmental use не реализована по A201, Slow Fall model не является HP proof, authored prepared play fixture не доказывает публичное создание. Новое сохранение current Phantasm/Daylight/Silence не расширяет эти fall claims.

Восемь retained current derived файлов — descriptor, четыре snapshots, matrix, collision ledger и API ledger — сознательно PROVISIONAL. Их stale состояние не скрыто и этим SOURCE carry не одобрено. Нужны установленные актуальные producer/owning результаты на дальнейшей квалификации; review не объявляет codec/API/pair PASS и не просит повторять уже принятую исходную кампанию ради формальности.
